package engine

import (
	"context"
	"reflect"
	"testing"

	"github.com/wizier/airvault/internal/ios"
)

func TestHardwareReport(t *testing.T) {
	p := newTestPhone(t)
	p.phone.SetValue("", "SerialNumber", "F2LXXXX")
	p.phone.SetValue("", "CarrierBundleInfoArray", []any{map[string]any{"CFBundleIdentifier": "com.apple.carrier", "Slot": "kOne"}})
	p.phone.SetValue("com.apple.disk_usage", "TotalDataCapacity", uint64(119<<30))
	p.phone.SetValue("com.apple.disk_usage", "TotalDiskCapacity", uint64(128<<30))
	p.phone.SetValue("com.apple.fmip", "IsAssociated", true)
	p.phone.Handle(ios.DiagnosticsService, xmlService(func(request map[string]any) map[string]any {
		if request["Request"] != "IORegistry" || request["EntryName"] != "AppleSmartBattery" {
			return map[string]any{"Status": "Failure"}
		}
		return map[string]any{"Status": "Success", "Diagnostics": map[string]any{
			"IORegistry": map[string]any{"CycleCount": 312, "Maximum Capacity Percent": 91, "InstantAmperage": -420},
		}}
	}))

	report, err := p.engine.HardwareReport(context.Background(), p.udid)
	if err != nil {
		t.Fatal(err)
	}
	if report.Lockdown.SerialNumber != "F2LXXXX" || report.Lockdown.ProductType != "iPhone17,1" ||
		!reflect.DeepEqual(report.Lockdown.Carriers, []CarrierBundle{{Bundle: "com.apple.carrier", Slot: "kOne"}}) {
		t.Errorf("lockdown = %+v", report.Lockdown)
	}
	if want := (DiskUsage{TotalDataCapacity: 119 << 30, TotalDiskCapacity: 128 << 30}); report.DiskUsage != want {
		t.Errorf("disk usage = %+v, want %+v", report.DiskUsage, want)
	}
	if report.FindMy == nil || !*report.FindMy {
		t.Errorf("find my = %v", report.FindMy)
	}
	if want := (BatteryGauge{CycleCount: 312, MaximumCapacityPercentWithSpaces: 91, InstantAmperage: -420}); report.Battery != want {
		t.Errorf("battery = %+v, want %+v", report.Battery, want)
	}
}

func TestHardwareReportBatteryLayouts(t *testing.T) {
	tests := []struct {
		name    string
		battery map[string]any // the AppleSmartBattery entry
		pack    map[string]any // BatteryData of the AppleSmartBatteryPack entry
		want    BatteryGauge
	}{
		{"top level wins over BatteryData",
			map[string]any{"CycleCount": 312, "DesignCapacity": 3349, "AppleRawMaxCapacity": 3100,
				"NominalChargeCapacity": 3010, "Temperature": 2950, "BatteryData": map[string]any{
					"CycleCount": 1, "DesignCapacity": 1, "AppleRawMaxCapacity": 1, "NominalChargeCapacity": 1}},
			map[string]any{"Temperature": 1},
			BatteryGauge{CycleCount: 312, DesignCapacity: 3349, AppleRawMaxCapacity: 3100,
				NominalChargeCapacity: 3010, Temperature: 2950}},
		{"iOS 27 keeps capacities in BatteryData, temperature and lifetime on the pack",
			map[string]any{"MaxCapacity": 100, "Voltage": 4359, "BatteryData": map[string]any{
				"CycleCount": 789, "DesignCapacity": 3544, "AppleRawMaxCapacity": 3255, "NominalChargeCapacity": 3154}},
			map[string]any{"Temperature": 2639, "LifetimeData": map[string]any{
				"MaximumTemperature": 43, "MaximumDischargeCurrent": -8076, "TotalOperatingTime": 26606}},
			BatteryGauge{MaxCapacity: 100, Voltage: 4359, CycleCount: 789, DesignCapacity: 3544,
				AppleRawMaxCapacity: 3255, NominalChargeCapacity: 3154, Temperature: 2639,
				Lifetime: LifetimeData{MaximumTemperature: 43, MaximumDischargeCurrent: -8076, TotalOperatingTime: 26606}}},
		{"earlier iOS keeps LifetimeData in BatteryData",
			map[string]any{"Temperature": 2950, "BatteryData": map[string]any{
				"LifetimeData": map[string]any{"MaximumTemperature": 41, "MinimumPackVoltage": 3010}}},
			map[string]any{"LifetimeData": map[string]any{"MaximumTemperature": 1}},
			BatteryGauge{Temperature: 2950, Lifetime: LifetimeData{MaximumTemperature: 41, MinimumPackVoltage: 3010}}},
		{"no temperature without a pack",
			map[string]any{"CycleCount": 789},
			nil,
			BatteryGauge{CycleCount: 789}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := newTestPhone(t)
			p.phone.Handle(ios.DiagnosticsService, xmlService(func(request map[string]any) map[string]any {
				switch {
				case request["Request"] != "IORegistry":
				case request["EntryName"] == "AppleSmartBattery":
					return map[string]any{"Status": "Success", "Diagnostics": map[string]any{"IORegistry": tt.battery}}
				case request["EntryClass"] == "AppleSmartBatteryPack" && tt.pack != nil:
					return map[string]any{"Status": "Success", "Diagnostics": map[string]any{
						"IORegistry": map[string]any{"BatteryData": tt.pack}}}
				}
				return map[string]any{"Status": "Failure"}
			}))

			report, err := p.engine.HardwareReport(context.Background(), p.udid)
			if err != nil {
				t.Fatal(err)
			}
			if report.Battery != tt.want {
				t.Errorf("battery = %+v, want %+v", report.Battery, tt.want)
			}
		})
	}
}

func TestHardwareReportChargerFlags(t *testing.T) {
	tests := []struct {
		name    string
		battery map[string]any
		want    BatteryGauge
	}{
		{"booleans",
			map[string]any{"ExternalConnected": true, "AdapterDetails": map[string]any{"Watts": 15, "IsWireless": true}},
			BatteryGauge{ExternalConnected: true, Adapter: AdapterDetails{Watts: 15, IsWireless: true}}},
		{"integers as booleans",
			map[string]any{"ExternalConnected": 1, "AdapterDetails": map[string]any{"Watts": 20, "IsWireless": 0}},
			BatteryGauge{ExternalConnected: true, Adapter: AdapterDetails{Watts: 20}}},
		{"unplugged", map[string]any{"ExternalConnected": 0}, BatteryGauge{}},
		{"a flag of another type fails the gauge", map[string]any{"CycleCount": 312, "ExternalConnected": "yes"}, BatteryGauge{}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := newTestPhone(t)
			p.phone.Handle(ios.DiagnosticsService, xmlService(func(request map[string]any) map[string]any {
				if request["EntryName"] != "AppleSmartBattery" {
					return map[string]any{"Status": "Failure"}
				}
				return map[string]any{"Status": "Success", "Diagnostics": map[string]any{"IORegistry": tt.battery}}
			}))

			report, err := p.engine.HardwareReport(context.Background(), p.udid)
			if err != nil {
				t.Fatal(err)
			}
			if report.Battery != tt.want {
				t.Errorf("battery = %+v, want %+v", report.Battery, tt.want)
			}
		})
	}
}

// Only the session is required: parts the phone does not provide stay zero.
func TestHardwareReportIsPartial(t *testing.T) {
	p := newTestPhone(t)
	report, err := p.engine.HardwareReport(context.Background(), p.udid)
	if err != nil {
		t.Fatal(err)
	}
	if report.FindMy != nil || report.Battery != (BatteryGauge{}) || report.Lockdown.ProductType != "iPhone17,1" {
		t.Fatalf("partial report = %+v", report)
	}
}

func TestStorageUsage(t *testing.T) {
	apps := map[string]any{
		"com.a.maps":  map[string]any{"StaticDiskUsage": uint64(300e6), "DynamicDiskUsage": uint64(1.2e9)},
		"com.b.notes": map[string]any{"StaticDiskUsage": uint64(50e6)},
		"com.c.bare":  map[string]any{},
	}
	tests := []struct {
		name   string
		photos any            // PhotoUsage in the factory domain; nil for none
		apps   map[string]any // the lookup result; nil fails the lookup
		want   StorageUsage
	}{
		{"photos and apps", uint64(185e9), apps, StorageUsage{Photos: 185e9, Apps: 1.55e9}},
		{"no photo count", nil, apps, StorageUsage{Apps: 1.55e9}},
		{"no app lookup", uint64(185e9), nil, StorageUsage{Photos: 185e9}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := newTestPhone(t)
			if tt.photos != nil {
				p.phone.SetValue("com.apple.disk_usage.factory", "PhotoUsage", tt.photos)
			}
			p.phone.Handle(ios.InstallationProxyService, xmlService(func(request map[string]any) map[string]any {
				options, _ := request["ClientOptions"].(map[string]any)
				if tt.apps == nil || request["Command"] != "Lookup" || options["ApplicationType"] != "User" {
					return map[string]any{"Error": "BadRequest"}
				}
				return map[string]any{"LookupResult": tt.apps}
			}))

			usage, err := p.engine.StorageUsage(context.Background(), p.udid)
			if err != nil {
				t.Fatal(err)
			}
			if usage != tt.want {
				t.Errorf("usage = %+v, want %+v", usage, tt.want)
			}
		})
	}
}
