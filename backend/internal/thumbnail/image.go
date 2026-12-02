package thumbnail

import (
	"bytes"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"sync"

	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp"

	"github.com/postpilot/backend/internal/llm"
)

// uprightJPEGQuality matches the browser's own encode of a post photo (POST-33).
const uprightJPEGQuality = 85

// Upright turns a stored post photo by its clockwise rotation (POST-107) so the model edits what
// the owner sees. An unturned photo is sent as stored.
func Upright(data []byte, rotation int) ([]byte, error) {
	turns := ((rotation % 360) + 360) % 360 / 90
	if turns == 0 {
		return data, nil
	}
	src, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("decode post photo: %w", err)
	}
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	if turns%2 == 1 {
		w, h = h, w
	}
	dst := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := b.Min.Y; y < b.Max.Y; y++ {
		for x := b.Min.X; x < b.Max.X; x++ {
			sx, sy := x-b.Min.X, y-b.Min.Y
			var dx, dy int
			switch turns {
			case 1:
				dx, dy = b.Dy()-1-sy, sx
			case 2:
				dx, dy = b.Dx()-1-sx, b.Dy()-1-sy
			default:
				dx, dy = sy, b.Dx()-1-sx
			}
			dst.Set(dx, dy, src.At(x, y))
		}
	}
	var out bytes.Buffer
	if err := jpeg.Encode(&out, dst, &jpeg.Options{Quality: uprightJPEGQuality}); err != nil {
		return nil, err
	}
	return out.Bytes(), nil
}

// SquarePNG reads the model's image and stores it square at edge px: an answer that is not
// square is centre-cropped first, then scaled. An image that cannot be read is bad output.
func SquarePNG(data []byte, edge int) ([]byte, error) {
	src, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("%w: unreadable image: %v", llm.ErrBadOutput, err)
	}
	b := src.Bounds()
	side := min(b.Dx(), b.Dy())
	if side <= 0 {
		return nil, llm.ErrNoImage
	}
	crop := image.Rect(b.Min.X+(b.Dx()-side)/2, b.Min.Y+(b.Dy()-side)/2, 0, 0)
	crop.Max = crop.Min.Add(image.Pt(side, side))
	dst := image.NewRGBA(image.Rect(0, 0, edge, edge))
	draw.CatmullRom.Scale(dst, dst.Bounds(), src, crop, draw.Src, nil)
	var out bytes.Buffer
	if err := png.Encode(&out, dst); err != nil {
		return nil, err
	}
	return out.Bytes(), nil
}

// blankCanvasEdge is the side of the plain canvas a sample with no photo is drawn on.
const blankCanvasEdge = 1024

var blankCanvas = sync.OnceValues(func() ([]byte, error) {
	canvas := image.NewRGBA(image.Rect(0, 0, blankCanvasEdge, blankCanvasEdge))
	draw.Draw(canvas, canvas.Bounds(), &image.Uniform{C: color.RGBA{R: 0xEC, G: 0xEA, B: 0xF0, A: 0xFF}}, image.Point{}, draw.Src)
	var out bytes.Buffer
	if err := jpeg.Encode(&out, canvas, &jpeg.Options{Quality: uprightJPEGQuality}); err != nil {
		return nil, fmt.Errorf("encode blank canvas: %w", err)
	}
	return out.Bytes(), nil
})

// BlankCanvas is the plain square a template sample is drawn on when the owner has no photo yet:
// the frame is designed around it and its window is filled by a real photo when the template is
// used.
func BlankCanvas() ([]byte, error) { return blankCanvas() }
