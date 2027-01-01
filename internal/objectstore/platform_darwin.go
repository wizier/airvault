package objectstore

import "golang.org/x/sys/unix"

// syncFilesystem flushes the whole filesystem, making prior writes and
// removals durable.
func (s *Store) syncFilesystem() error {
	return unix.Sync()
}

// Space is what an unprivileged writer may still use on the store's volume, and
// the most it could: what the filesystem reserves for root is in neither.
func (s *Store) Space() (free, total uint64, err error) {
	var stat unix.Statfs_t
	if err := unix.Statfs(s.root, &stat); err != nil {
		return 0, 0, err
	}
	block := uint64(stat.Bsize)
	return stat.Bavail * block, (stat.Blocks - stat.Bfree + stat.Bavail) * block, nil
}
