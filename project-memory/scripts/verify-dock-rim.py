#!/usr/bin/env python3
"""Actual Mesa GL pixel checks for the production lifted-lens fragment.

Requires Linux EGL/OpenGL, numpy and Pillow. This is not a WeChat device test.
"""
import argparse
import ctypes as C
import os
from pathlib import Path
import re

import numpy as np
from PIL import Image

os.environ.setdefault('EGL_PLATFORM', 'surfaceless')
I, U, P, F = C.c_int, C.c_uint, C.c_void_p, C.c_float


def api(lib, name, result, args):
    fn = getattr(lib, name)
    fn.restype, fn.argtypes = result, args
    return fn


class Pixels:
    def __init__(self, renderer):
        e, self.g = C.CDLL('libEGL.so.1'), C.CDLL('libGL.so.1')
        d = api(e, 'eglGetDisplay', P, [P])(None)
        major, minor = I(), I()
        assert api(e, 'eglInitialize', I, [P, C.POINTER(I), C.POINTER(I)])(d, C.byref(major), C.byref(minor))
        assert api(e, 'eglBindAPI', I, [I])(0x30A2)
        attrs = (I * 13)(0x3033, 1, 0x3040, 8, 0x3024, 8, 0x3023, 8, 0x3022, 8, 0x3021, 8, 0x3038)
        config, count = P(), I()
        assert api(e, 'eglChooseConfig', I, [P, C.POINTER(I), C.POINTER(P), I, C.POINTER(I)])(d, attrs, C.byref(config), 1, C.byref(count)) and count.value
        surface = api(e, 'eglCreatePbufferSurface', P, [P, P, C.POINTER(I)])(d, config, (I * 5)(0x3057, 1125, 0x3056, 384, 0x3038))
        ctx = api(e, 'eglCreateContext', P, [P, P, P, C.POINTER(I)])(d, config, None, (I * 1)(0x3038))
        assert surface and ctx and api(e, 'eglMakeCurrent', I, [P, P, P, P])(d, surface, surface, ctx)
        self.call = lambda name, result, args, *values: api(self.g, name, result, args)(*values)
        print('GL:', self.call('glGetString', C.c_char_p, [U], 0x1F02).decode())
        text = renderer.read_text()
        shaders = []
        for name, kind in [('VERTEX_SHADER', 0x8B31), ('FRAGMENT_SHADER', 0x8B30)]:
            body = re.search(r'const ' + name + r' = `([\s\S]*?)`', text).group(1).replace('precision highp float;', '')
            shader = self.call('glCreateShader', U, [U], kind)
            self.call('glShaderSource', None, [U, I, C.POINTER(C.c_char_p), P], shader, 1, (C.c_char_p * 1)(body.encode()), None)
            self.call('glCompileShader', None, [U], shader)
            ok, log = I(), C.create_string_buffer(8192)
            self.call('glGetShaderiv', None, [U, U, C.POINTER(I)], shader, 0x8B81, C.byref(ok))
            self.call('glGetShaderInfoLog', None, [U, I, P, P], shader, 8192, None, log)
            assert ok.value, log.value.decode()
            shaders.append(shader)
        self.program = self.call('glCreateProgram', U, [])
        for shader in shaders:
            self.call('glAttachShader', None, [U, U], self.program, shader)
        self.call('glLinkProgram', None, [U], self.program)
        ok = I()
        self.call('glGetProgramiv', None, [U, U, C.POINTER(I)], self.program, 0x8B82, C.byref(ok))
        assert ok.value, 'shader link failed'
        self.call('glUseProgram', None, [U], self.program)
        vertices = np.array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1], dtype=np.float32)
        buffer = U()
        self.call('glGenBuffers', None, [I, C.POINTER(U)], 1, C.byref(buffer))
        self.call('glBindBuffer', None, [U, U], 0x8892, buffer.value)
        self.call('glBufferData', None, [U, C.c_size_t, P, U], 0x8892, vertices.nbytes, vertices.ctypes.data, 0x88E4)
        pos = self.call('glGetAttribLocation', I, [U, C.c_char_p], self.program, b'a_position')
        self.call('glEnableVertexAttribArray', None, [U], pos)
        self.call('glVertexAttribPointer', None, [U, I, U, U, I, P], pos, 2, 0x1406, 0, 0, None)
        self.call('glDisable', None, [U], 0x0BE2)
        self.textures = (U * 4)()
        self.call('glGenTextures', None, [I, C.POINTER(U)], 4, self.textures)

    def uniform(self, name, *values, integer=False):
        loc = self.call('glGetUniformLocation', I, [U, C.c_char_p], self.program, name.encode())
        kind = 'i' if integer else 'f'
        self.call('glUniform' + str(len(values)) + kind, None, [I] + [I if integer else F] * len(values), loc, *values)

    def render(self, scene, dpr, lift, mask=None):
        h, w = scene.shape[:2]
        blank = np.full_like(scene, 255)
        mask_data = np.zeros_like(scene) if mask is None else mask
        data = [np.flipud(scene).copy(), np.zeros((2, 1, 4), dtype=np.uint8), np.flipud(blank).copy(), mask_data]
        for unit, pixels in enumerate(data):
            self.call('glActiveTexture', None, [U], 0x84C0 + unit)
            self.call('glBindTexture', None, [U, U], 0x0DE1, self.textures[unit])
            for key, value in [(0x2801, 0x2601), (0x2800, 0x2601), (0x2802, 0x812F), (0x2803, 0x812F)]:
                self.call('glTexParameteri', None, [U, U, I], 0x0DE1, key, value)
            self.call('glTexImage2D', None, [U, I, I, I, I, I, U, U, P], 0x0DE1, 0, 0x1908, pixels.shape[1], pixels.shape[0], 0, 0x1908, 0x1401, pixels.ctypes.data)
        for name, unit in [('u_input', 0), ('u_navContent', 1), ('u_dock', 2), ('u_pageText', 3)]:
            self.uniform(name, unit, integer=True)
        for name, value in [('u_mode', 3), ('u_lift', lift), ('u_dpr', dpr), ('u_radius', 38.5 * dpr), ('u_refraction', 2.4), ('u_overlay', 1), ('u_backgroundLuminance', 1), ('u_hasPageText', 0 if mask is None else 1)]:
            self.uniform(name, value)
        self.uniform('u_resolution', w, h)
        self.uniform('u_texel', 1 / w, 1 / h)
        self.uniform('u_rect', *[x * dpr for x in (136, 25.5, 99, 77)])
        self.uniform('u_outputRect', *[x * dpr for x in (13, 30.5, 349, 67)])
        self.uniform('u_navRect', *[x * dpr for x in (16, 32, 343, 64)])
        self.call('glViewport', None, [I, I, I, I], 0, 0, w, h)
        self.call('glDrawArrays', None, [U, I, I], 4, 0, 6)
        out = np.empty_like(scene)
        self.call('glReadPixels', None, [I, I, I, I, U, U, P], 0, 0, w, h, 0x1908, 0x1401, out.ctypes.data)
        return np.flipud(out).copy()


def depth_field(dpr, rect, radius):
    y, x = np.mgrid[:128 * dpr, :375 * dpr]
    point = np.stack(((x + .5) / dpr, (y + .5) / dpr), -1)
    half = np.array(rect[2:]) / 2
    q = np.abs(point - np.array(rect[:2]) - half) - half + radius
    return -(np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(np.maximum(q[..., 0], q[..., 1]), 0) - radius)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--renderer', type=Path, default=Path(__file__).resolve().parents[2] / 'components/liquid-dock/renderer.js')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    gl = Pixels(args.renderer)
    stats = []
    for dpr in (1, 2, 3):
        white = np.full((128 * dpr, 375 * dpr, 4), 255, dtype=np.uint8)
        scene = white.copy()
        for x in range(137, 235, 7):
            scene[43 * dpr:86 * dpr, x * dpr:(x + 2) * dpr, :3] = 20
        depth = depth_field(dpr, (136, 25.5, 99, 77), 38.5)
        deep = depth > 12.5
        beyond_color_rim = depth > 5
        ink = scene[..., 0] < 128
        for lift in (0, .25, .5, 1):
            baseline, result = gl.render(white, dpr, lift), gl.render(scene, dpr, lift)
            difference = baseline[..., :3].astype(int) - result[..., :3].astype(int)
            dark = difference.max(-1) > 8
            ghost = int(np.count_nonzero(dark & ~ink & deep))
            chroma = difference.max(-1) - difference.min(-1)
            escaped_color = int(np.count_nonzero((chroma > 10) & beyond_color_rim))
            assert ghost == 0, f'DPR{dpr} lift{lift}: {ghost} central ghost pixels'
            assert escaped_color == 0, f'DPR{dpr} lift{lift}: color escaped narrow rim'
            stats.append((dpr, lift, ghost, int(np.count_nonzero(chroma > 10))))
            if args.output and dpr == 3 and lift == 1:
                args.output.mkdir(parents=True, exist_ok=True)
                Image.fromarray(result).save(args.output / 'nav-edge-rgba.png')
        mask = np.zeros_like(white)
        mask[29 * dpr:40 * dpr, 160 * dpr:210 * dpr, 3] = 255
        baseline, text_result = gl.render(white, dpr, 1), gl.render(white, dpr, 1, mask)
        assert np.array_equal(baseline[beyond_color_rim], text_result[beyond_color_rim]), 'page text mask leaked a copy into the center'
        protruding = beyond_color_rim & (depth_field(dpr, (13, 30.5, 349, 67), 32) < -1)
        assert not np.any(text_result[..., 3][protruding]), 'protruding lens center must expose native WXML'
        flat_chroma = baseline[..., :3].max(-1).astype(int) - baseline[..., :3].min(-1).astype(int)
        assert flat_chroma[baseline[..., 3] > 0].max() <= 2, 'flat white generated a colored outline'
        # A white backdrop must still reveal the neutral inner bevel.
        bevel = (depth > 2) & (depth < 4) & (np.abs(np.indices(depth.shape)[0] / dpr - 64) > 30)
        assert baseline[..., :3][bevel].mean() < 250, 'white glass lost its visible inner thickness'
        if args.output and dpr == 3:
            Image.fromarray(text_result).save(args.output / 'page-text-edge-rgba.png')
    assert stats[-1][-1] > 0, 'high-contrast edge produced no dispersion'
    # A folded source-coordinate map produces repeated strokes. Check both
    # capsule normals and channel rays across the strongest lifted shoulder.
    depth = np.linspace(0, 38.5, 2001)
    normal = 1 - depth / 38.5
    shoulder = 1 - np.clip(depth / 12, 0, 1) ** 2 * (3 - 2 * np.clip(depth / 12, 0, 1))
    for channel in (-2.4, 0, 2.4):
        source_radius = 38.5 - depth - normal * 7 * shoulder + normal * channel
        assert np.all(np.diff(source_radius) < 0), 'bevel rays folded into repeated glyphs'
    print('PASS real GL pixels:', stats)
    print('PASS neutral visible bevel, monotonic channel rays, page text only at edge, no central copy, transparent protruding center')


if __name__ == '__main__':
    main()
