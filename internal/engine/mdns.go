package engine

import (
	"errors"
	"net"
	"syscall"
)

const mdnsPort = 5353

// WiFiDiscoveryBlocked reports whether another process holds the mDNS port
// exclusively: netmuxd then stays up but finds no phone over Wi-Fi.
func WiFiDiscoveryBlocked() bool { return udpPortHeld(mdnsPort) }

// udpPortHeld opens port the way netmuxd does: for a multicast address Go
// makes the socket shareable.
func udpPortHeld(port int) bool {
	conn, err := net.ListenUDP("udp4", &net.UDPAddr{IP: net.IPv4(224, 0, 0, 251), Port: port})
	if err != nil {
		return errors.Is(err, syscall.EADDRINUSE)
	}
	_ = conn.Close()
	return false
}
