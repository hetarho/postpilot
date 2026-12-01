package market

import "time"

// ViewURLTTL is how long the view URLs of a listing example's two images stay valid.
const ViewURLTTL = 10 * time.Minute

// ReportReasonMaxChars bounds the reason a viewer gives when reporting a listing (MARKET-11),
// counted in Unicode scalar values.
const ReportReasonMaxChars = 300

// maxNameAttempts bounds the numeric suffixes an import tries for a free name.
const maxNameAttempts = 1000
