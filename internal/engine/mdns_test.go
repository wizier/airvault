package engine

import (
	"net"
	"testing"
)

// Only an exclusive holder blocks the port: mDNS services that share it
// leave room for netmuxd.
func TestUDPPortHeld(t *testing.T) {
	exclusive, err := net.ListenUDP("udp4", &net.UDPAddr{})
	if err != nil {
		t.Fatal(err)
	}
	port := exclusive.LocalAddr().(*net.UDPAddr).Port
	if !udpPortHeld(port) {
		t.Error("an exclusively held port reads as available")
	}
	_ = exclusive.Close()

	shared, err := net.ListenUDP("udp4", &net.UDPAddr{IP: net.IPv4(224, 0, 0, 251), Port: port})
	if err != nil {
		t.Fatal(err)
	}
	defer shared.Close()
	if udpPortHeld(port) {
		t.Error("a shared port reads as held")
	}
}
