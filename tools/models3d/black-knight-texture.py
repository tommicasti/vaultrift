import colorsys
import sys

from PIL import Image

source, target = sys.argv[1], sys.argv[2]
image = Image.open(source).convert('RGBA')
pixels = image.load()

for y in range(image.height):
    for x in range(image.width):
        r, g, b, a = pixels[x, y]
        hue, light, saturation = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        if saturation < 0.18:
            light = light * 0.42
            r2, g2, b2 = colorsys.hls_to_rgb(0.72, light, 0.18)
        elif hue < 0.04 or hue > 0.9:
            r2, g2, b2 = colorsys.hls_to_rgb(0.78, light * 0.55, saturation * 0.7)
        elif 0.1 < hue < 0.18 and saturation > 0.6:
            r2, g2, b2 = colorsys.hls_to_rgb(0.0, light * 0.6, saturation)
        else:
            r2, g2, b2 = colorsys.hls_to_rgb(hue, light * 0.55, saturation * 0.6)
        pixels[x, y] = (round(r2 * 255), round(g2 * 255), round(b2 * 255), a)

image.save(target)
