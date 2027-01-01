package handler

import (
	"net/http"

	"github.com/wizier/airvault/internal/service"

	"github.com/labstack/echo/v5"
)

type statusResponse struct {
	Muxer   service.MuxerStatus   `json:"muxer"`
	Running []service.RunProgress `json:"running"`
}

type backupDiskResponse struct {
	Free  uint64 `json:"free"`
	Total uint64 `json:"total"`
}

// GET /api/status
func (h *Handler) status(c *echo.Context) error {
	return c.JSON(http.StatusOK, statusResponse{Muxer: h.svc.Muxer(), Running: h.svc.Running()})
}

// GET /api/backup-disk
//
// Apart from the status, which must answer even when the volume, say a lost
// network share, does not.
func (h *Handler) backupDisk(c *echo.Context) error {
	free, total, err := h.svc.BackupDisk()
	if err != nil {
		return err
	}
	return c.JSON(http.StatusOK, backupDiskResponse{Free: free, Total: total})
}
