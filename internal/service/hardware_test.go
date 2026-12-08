package service

import (
	"reflect"
	"testing"

	"github.com/wizier/airvault/internal/engine"
)

func TestFriendlyCarrier(t *testing.T) {
	cases := []struct{ in, want string }{
		{"com.apple.MTS_ru", "MTS (RU)"},
		{"com.apple.ATT_US", "ATT (US)"},
		{"com.apple.CarrierDefault", ""},
		{"", ""},
		{"com.apple.Unknown", "Unknown"}, // no locale suffix -> keep the bare name
	}
	for _, c := range cases {
		if got := friendlyCarrier(c.in); got != c.want {
			t.Errorf("friendlyCarrier(%q) = %q, want %q", c.in, got, c.want)
		}
	}
}

func TestBatteryHealthMapping(t *testing.T) {
	type gauge = engine.BatteryGauge
	tests := []struct {
		name       string
		battery    gauge
		wantHealth uint64
		wantMax    uint64
	}{
		{"normalized max capacity is not health",
			gauge{MaxCapacity: 100, NominalChargeCapacity: 3829, AppleRawMaxCapacity: 3800, DesignCapacity: 4352}, 88, 3829},
		{"raw capacity fallback", gauge{AppleRawMaxCapacity: 1521, DesignCapacity: 1550}, 98, 1521},
		{"legacy max capacity in milliamp hours", gauge{MaxCapacity: 1397, DesignCapacity: 1430}, 98, 1397},
		{"explicit compact OS percentage wins",
			gauge{MaximumCapacityPercent: 86, NominalChargeCapacity: 3829, DesignCapacity: 4352}, 86, 3829},
		{"explicit spaced OS percentage wins", gauge{MaximumCapacityPercent: 86, MaximumCapacityPercentWithSpaces: 84,
			NominalChargeCapacity: 3829, DesignCapacity: 4352}, 84, 3829},
		{"replacement battery is capped at one hundred", gauge{NominalChargeCapacity: 4500, DesignCapacity: 4352}, 100, 4500},
		{"missing baseline omits health", gauge{NominalChargeCapacity: 3829}, 0, 3829},
		{"negative values are discarded",
			gauge{MaxCapacity: -1, NominalChargeCapacity: -1, AppleRawMaxCapacity: -1, DesignCapacity: -1}, 0, 0},
	}
	for _, tt := range tests {
		got := hardwareInfo(engine.HardwareReport{Battery: tt.battery})
		if got.BatteryHealthPct != tt.wantHealth || got.BatteryMaxCapacity != tt.wantMax {
			t.Errorf("%s: health %d max %d, want %d and %d",
				tt.name, got.BatteryHealthPct, got.BatteryMaxCapacity, tt.wantHealth, tt.wantMax)
		}
	}
}

func TestBatteryLifetimeMapping(t *testing.T) {
	type lifetime = engine.LifetimeData
	tests := []struct {
		name     string
		lifetime lifetime
		want     HardwareInfo
	}{
		{"whole degrees", lifetime{MaximumTemperature: 43, MinimumTemperature: -5},
			HardwareInfo{BatteryLifetimeMaxTemp: 4300, BatteryLifetimeMinTemp: -500}},
		{"tenths of a degree", lifetime{MaximumTemperature: 425, AverageTemperature: 237},
			HardwareInfo{BatteryLifetimeMaxTemp: 4250, BatteryLifetimeAvgTemp: 2370}},
		{"hundredths of a degree", lifetime{MaximumTemperature: 4512, MinimumTemperature: -1250},
			HardwareInfo{BatteryLifetimeMaxTemp: 4512, BatteryLifetimeMinTemp: -1250}},
		{"discharge current is stored negative", lifetime{MaximumChargeCurrent: 7061, MaximumDischargeCurrent: -8076},
			HardwareInfo{BatteryMaxChargeCurrentMa: 7061, BatteryMaxDischargeCurrentMa: 8076}},
		{"voltages and operating time", lifetime{MaximumPackVoltage: 4452, MinimumPackVoltage: 3010, TotalOperatingTime: 26606},
			HardwareInfo{BatteryMaxPackVoltageMv: 4452, BatteryMinPackVoltageMv: 3010, BatteryOperatingHours: 26606}},
		{"negative voltages and time are discarded", lifetime{MaximumPackVoltage: -1, TotalOperatingTime: -1},
			HardwareInfo{}},
		{"no lifetime log", lifetime{}, HardwareInfo{}},
	}
	for _, tt := range tests {
		got := hardwareInfo(engine.HardwareReport{Battery: engine.BatteryGauge{Lifetime: tt.lifetime}})
		if !reflect.DeepEqual(got, tt.want) {
			t.Errorf("%s: got %+v, want %+v", tt.name, got, tt.want)
		}
	}
}

func TestChargerAndStorageMapping(t *testing.T) {
	type gauge = engine.BatteryGauge
	adapter := engine.AdapterDetails{Watts: 20, IsWireless: true}
	tests := []struct {
		name   string
		report engine.HardwareReport
		want   HardwareInfo
	}{
		{"charger while plugged in",
			engine.HardwareReport{Battery: gauge{ExternalConnected: true, Adapter: adapter}},
			HardwareInfo{ChargerWatts: 20, ChargerWireless: true}},
		{"no charger once unplugged", engine.HardwareReport{Battery: gauge{Adapter: adapter}}, HardwareInfo{}},
		{"negative watts are discarded",
			engine.HardwareReport{Battery: gauge{ExternalConnected: true, Adapter: engine.AdapterDetails{Watts: -1}}},
			HardwareInfo{}},
		{"model capacity",
			engine.HardwareReport{DiskUsage: engine.DiskUsage{TotalDiskCapacity: 512e9}},
			HardwareInfo{DiskTotalCapacity: 512e9}},
	}
	for _, tt := range tests {
		if got := hardwareInfo(tt.report); !reflect.DeepEqual(got, tt.want) {
			t.Errorf("%s: got %+v, want %+v", tt.name, got, tt.want)
		}
	}
}
