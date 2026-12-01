/** Saves the square at `url` as a file: the bytes are read first and handed to the browser as a
 *  local object, because a cross-origin link ignores the `download` name. Answers whether the
 *  file was handed over; a refused or failed read leaves nothing behind. */
export async function downloadImage(url: string, fileName: string): Promise<boolean> {
  try {
    const response = await fetch(url)
    if (!response.ok) return false
    const objectUrl = URL.createObjectURL(await response.blob())
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = fileName
    link.click()
    URL.revokeObjectURL(objectUrl)
    return true
  } catch {
    return false
  }
}
