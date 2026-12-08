package engine

import (
	"cmp"
	"context"
	"fmt"
	"log/slog"
	"sync"

	"github.com/wizier/airvault/internal/ios"
)

// HardwareReport is raw device facts; interpreting them is the service's job.
type HardwareReport struct {
	Lockdown  LockdownValues
	DiskUsage DiskUsage
	Battery   BatteryGauge
	// com.apple.fmip IsAssociated; nil when the read was unavailable.
	FindMy *bool
}

type LockdownValues struct {
	SerialNumber     string          `plist:"SerialNumber"`
	ProductType      string          `plist:"ProductType"`
	ModelNumber      string          `plist:"ModelNumber"`
	HardwareModel    string          `plist:"HardwareModel"`
	RegionInfo       string          `plist:"RegionInfo"`
	WiFiAddress      string          `plist:"WiFiAddress"`
	BluetoothAddress string          `plist:"BluetoothAddress"`
	PhoneNumber      string          `plist:"PhoneNumber"`
	BuildVersion     string          `plist:"BuildVersion"`
	TimeZone         string          `plist:"TimeZone"`
	IMEI             string          `plist:"InternationalMobileEquipmentIdentity"`
	IMEI2            string          `plist:"InternationalMobileEquipmentIdentity2"`
	Carriers         []CarrierBundle `plist:"CarrierBundleInfoArray"`
}

type CarrierBundle struct {
	Bundle string `plist:"CFBundleIdentifier"`
	Slot   string `plist:"Slot"`
}

type DiskUsage struct {
	TotalDiskCapacity   uint64 `plist:"TotalDiskCapacity"`
	TotalDataCapacity   uint64 `plist:"TotalDataCapacity"`
	AmountDataAvailable uint64 `plist:"AmountDataAvailable"`
	TotalDataAvailable  uint64 `plist:"TotalDataAvailable"`
}

type BatteryGauge struct {
	MaxCapacity                      int64          `plist:"MaxCapacity"`
	MaximumCapacityPercent           int64          `plist:"MaximumCapacityPercent"`
	MaximumCapacityPercentWithSpaces int64          `plist:"Maximum Capacity Percent"`
	CycleCount                       int64          `plist:"CycleCount"`
	DesignCapacity                   int64          `plist:"DesignCapacity"`
	AppleRawMaxCapacity              int64          `plist:"AppleRawMaxCapacity"`
	NominalChargeCapacity            int64          `plist:"NominalChargeCapacity"`
	Voltage                          int64          `plist:"Voltage"`
	InstantAmperage                  int64          `plist:"InstantAmperage"`
	Temperature                      int64          `plist:"Temperature"`
	Serial                           string         `plist:"Serial"`
	Lifetime                         LifetimeData   `plist:"LifetimeData"`
	ExternalConnected                RelayBool      `plist:"ExternalConnected"`
	Adapter                          AdapterDetails `plist:"AdapterDetails"`
}

// UnmarshalPlist reads BatteryData under the top level: iOS 27 moved the
// capacities there, and the gauge keeps LifetimeData there.
func (g *BatteryGauge) UnmarshalPlist(unmarshal func(any) error) error {
	type fields BatteryGauge // without this method, so decoding does not recurse
	var nested struct {
		BatteryData fields `plist:"BatteryData"`
	}
	if err := unmarshal(&nested); err != nil {
		return err
	}
	*g = BatteryGauge(nested.BatteryData)
	return unmarshal((*fields)(g))
}

// RelayBool is an IORegistry boolean, which the relay sends as true/false or
// as 0/1 depending on the iOS version.
type RelayBool bool

func (b *RelayBool) UnmarshalPlist(unmarshal func(any) error) error {
	var value any
	if err := unmarshal(&value); err != nil {
		return err
	}
	switch value := value.(type) {
	case bool:
		*b = RelayBool(value)
	case uint64:
		*b = value != 0
	case int64:
		*b = value != 0
	default:
		return fmt.Errorf("%w: %T is not a boolean", ios.ErrProtocol, value)
	}
	return nil
}

type AdapterDetails struct {
	Watts      int64     `plist:"Watts"`
	IsWireless RelayBool `plist:"IsWireless"`
}

// LifetimeData is the gauge's log over the pack's whole life. Apple documents
// no units for it.
type LifetimeData struct {
	MaximumTemperature      int64 `plist:"MaximumTemperature"`
	MinimumTemperature      int64 `plist:"MinimumTemperature"`
	AverageTemperature      int64 `plist:"AverageTemperature"`
	MaximumChargeCurrent    int64 `plist:"MaximumChargeCurrent"`
	MaximumDischargeCurrent int64 `plist:"MaximumDischargeCurrent"`
	MaximumPackVoltage      int64 `plist:"MaximumPackVoltage"`
	MinimumPackVoltage      int64 `plist:"MinimumPackVoltage"`
	TotalOperatingTime      int64 `plist:"TotalOperatingTime"`
}

// HardwareReport requires only the session: each read is bounded on its own
// and a failed one leaves its part zero.
func (e *Engine) HardwareReport(ctx context.Context, device DeviceID) (HardwareReport, error) {
	return call(ctx, uiCallTimeout, "hardware report", func(ctx context.Context) (HardwareReport, error) {
		session, err := e.openSession(ctx, string(device))
		if err != nil {
			return HardwareReport{}, err
		}
		defer session.Close()
		var report HardwareReport
		var wg sync.WaitGroup
		wg.Go(func() { report.Battery = e.batteryGauge(ctx, string(device)) })

		// The lockdown reads share one connection, and a read that times out
		// leaves it torn: the ones after it are skipped.
		reads := []func(context.Context) error{
			func(ctx context.Context) (err error) {
				report.Lockdown, err = session.Value[LockdownValues](ctx, "", "")
				return err
			},
			func(ctx context.Context) (err error) {
				report.DiskUsage, err = session.Value[DiskUsage](ctx, "com.apple.disk_usage", "")
				return err
			},
			func(ctx context.Context) error {
				associated, err := session.Value[bool](ctx, "com.apple.fmip", "IsAssociated")
				if err == nil {
					report.FindMy = &associated
				}
				return err
			},
		}
		for _, read := range reads {
			readCtx, cancel := context.WithTimeout(ctx, probeTimeout)
			_ = read(readCtx)
			timedOut := readCtx.Err() != nil
			cancel()
			if timedOut {
				break
			}
		}
		wg.Wait()
		return report, nil
	})
}

// batteryGauge is short and best effort: the relay can hang on Wi-Fi.
func (e *Engine) batteryGauge(ctx context.Context, udid string) BatteryGauge {
	ctx, cancel := context.WithTimeout(ctx, probeTimeout)
	defer cancel()
	conn, err := e.openService(ctx, udid, ios.DiagnosticsService)
	if err != nil {
		slog.WarnContext(ctx, "no battery gauge", "udid", udid, "error", err)
		return BatteryGauge{}
	}
	diagnostics := ios.NewDiagnostics(conn)
	defer diagnostics.Close()
	gauge, err := diagnostics.IORegistry[BatteryGauge](ctx, "AppleSmartBattery")
	if err != nil {
		slog.WarnContext(ctx, "no battery gauge", "udid", udid, "error", err)
		return BatteryGauge{}
	}
	if gauge.Temperature != 0 && gauge.Lifetime != (LifetimeData{}) {
		return gauge
	}
	// iOS 27.2 keeps the temperature on the pack entry, and macOS 27 the lifetime log.
	pack, err := diagnostics.IORegistryClass[BatteryGauge](ctx, "AppleSmartBatteryPack")
	if err != nil {
		slog.WarnContext(ctx, "no battery pack", "udid", udid, "error", err)
		return gauge
	}
	gauge.Temperature = cmp.Or(gauge.Temperature, pack.Temperature)
	if gauge.Lifetime == (LifetimeData{}) {
		gauge.Lifetime = pack.Lifetime
	}
	return gauge
}

// StorageUsage is what the phone counts on request, which takes seconds: iOS 27
// sizes the photo library on each read and every app on each lookup.
type StorageUsage struct {
	Photos uint64 `json:"photos,omitempty"`
	Apps   uint64 `json:"apps,omitempty"` // user apps with their data
}

// StorageUsage requires only the session: a count that fails stays zero.
func (e *Engine) StorageUsage(ctx context.Context, device DeviceID) (StorageUsage, error) {
	return call(ctx, deviceWorkTimeout, "storage usage", func(ctx context.Context) (StorageUsage, error) {
		session, err := e.openSession(ctx, string(device))
		if err != nil {
			return StorageUsage{}, err
		}
		defer session.Close()
		var usage StorageUsage
		var wg sync.WaitGroup
		wg.Go(func() { usage.Apps = e.appsUsage(ctx, device) })
		// iOS 27 keeps the photo count only in the factory domain.
		usage.Photos, err = session.Value[uint64](ctx, "com.apple.disk_usage.factory", "PhotoUsage")
		if err != nil {
			slog.WarnContext(ctx, "no photo usage", "udid", device, "error", err)
		}
		wg.Wait()
		return usage, nil
	})
}

func (e *Engine) appsUsage(ctx context.Context, device DeviceID) uint64 {
	var lookup map[string]map[string]any
	err := e.installationProxy(ctx, device, func(proxy *ios.InstallationProxy) (err error) {
		lookup, err = proxy.LookupApps(ctx, "User", []string{"StaticDiskUsage", "DynamicDiskUsage"})
		return err
	})
	if err != nil {
		slog.WarnContext(ctx, "no apps usage", "udid", device, "error", err)
		return 0
	}
	var total uint64
	for _, info := range lookup {
		bundle, _ := info["StaticDiskUsage"].(uint64)
		data, _ := info["DynamicDiskUsage"].(uint64)
		total += bundle + data
	}
	return total
}
