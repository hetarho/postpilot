package thumbnail

import "time"

// SetClock lets a test place each handshake at a chosen instant.
func (p *Photos) SetClock(now func() time.Time) { p.now = now }

// The prefixes the two sweepers list; the photo prefix is in neither.
const (
	RunPrefix  = runPrefix
	PostPrefix = postPrefix
)
