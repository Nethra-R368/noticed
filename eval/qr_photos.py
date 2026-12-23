"""Which QR code can a camera read when it is small, blurred, tilted and noisy, as in a photo from the back of a room?
Run: node eval/qr_codes.mjs, then python eval/qr_photos.py            (needs opencv-python and numpy)"""
import json
import pathlib

import cv2
import numpy as np

codes = json.loads((pathlib.Path(__file__).parent / '.cache' / 'codes.json').read_text(encoding='utf-8'))
rng = np.random.default_rng(7)
readers = [cv2.QRCodeDetector(), cv2.QRCodeDetectorAruco()]
PHOTOS = 16


def can_read(image, text):
    for reader in readers:
        try:
            if reader.detectAndDecode(image)[0] == text:
                return True
        except cv2.error:
            pass
    return False


def photo(rows, width):
    """A grey wall with the code on it: tilted, shrunk to `width` pixels, blurred, with less contrast and some noise."""
    code = np.pad(np.array([[0 if c == '1' else 255 for c in row] for row in rows], np.uint8), 4, constant_values=255)
    code = cv2.resize(code, None, fx=8, fy=8, interpolation=cv2.INTER_NEAREST).astype(np.float32)
    size = code.shape[0]
    n = size + 300
    wall = np.full((n, n), 90, np.float32)
    wall[150:150 + size, 150:150 + size] = code
    shift = lambda: abs(rng.uniform(-.05, .05) * n)
    corners = np.float32([[0, 0], [n, 0], [n, n], [0, n]])
    moved = corners + np.float32([[shift(), shift()], [-shift(), shift()], [-shift(), -shift()], [shift(), -shift()]])
    wall = cv2.warpPerspective(wall, cv2.getPerspectiveTransform(corners, moved), (n, n), borderValue=90)
    small = cv2.resize(wall, None, fx=width / size, fy=width / size, interpolation=cv2.INTER_AREA)
    small = cv2.GaussianBlur(small, (0, 0), .7) * .8 + 25 + rng.normal(0, 5, small.shape)
    return cv2.resize(np.clip(small, 0, 255).astype(np.uint8), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)


print(f'photos read out of {PHOTOS}, by the width of the code in the photo:')
for width in (160, 180, 200, 220, 240, 260, 300, 360):
    read = {name: sum(can_read(photo(c['rows'], width), c['text']) for _ in range(PHOTOS)) for name, c in codes.items()}
    print(f'  {width} pixels   ' + '   '.join(f'{name} {k}' for name, k in read.items()))
