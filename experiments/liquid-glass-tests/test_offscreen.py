#!/usr/bin/env python3
"""Compile and execute the experiment's actual GLSL with Mesa EGL.

This deliberately reports the renderer string from OpenGL. Passing here is not
evidence of WeChat or mobile-GPU compatibility.
"""

from __future__ import annotations

import json
import math
import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

try:
    import moderngl
    import numpy as np
    from PIL import Image
except ImportError as exc:  # pragma: no cover - operator guidance
    raise SystemExit(
        f"missing test dependency: {exc.name}; run python3 -m pip install -r requirements.txt"
    ) from exc


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RENDERER = ROOT / "experiments/liquid-glass-miniprogram/lib/renderer.js"
PHOTO = ROOT / "experiments/liquid-glass-miniprogram/assets/factory.jpg"
ARTIFACTS = HERE / "artifacts"
WIDTH = 240
HEIGHT = 416
NAV_Y = HEIGHT - 92


def load_shader_sources() -> tuple[str, str]:
    script = (
        "const r=require(process.argv[1]);"
        "process.stdout.write(JSON.stringify([r.VERTEX_SHADER,r.FRAGMENT_SHADER]));"
    )
    result = subprocess.run(
        ["node", "-e", script, str(RENDERER)],
        check=True,
        text=True,
        capture_output=True,
    )
    vertex, fragment = json.loads(result.stdout)
    assert "roundedBoxSdf" in fragment and "blur9" in fragment
    return vertex, fragment


def desktop_glsl(vertex: str, fragment: str) -> tuple[str, str]:
    vertex = re.sub(r"\battribute\b", "in", vertex)
    vertex = re.sub(r"\bvarying\b", "out", vertex)
    fragment = re.sub(r"precision\s+(?:highp|mediump)\s+float\s*;", "", fragment, count=1)
    fragment = re.sub(r"\bvarying\b", "in", fragment)
    fragment = re.sub(r"\btexture2D\b", "texture", fragment)
    fragment = fragment.replace("gl_FragColor", "fragColor")
    vertex = "#version 330\n" + vertex
    fragment = "#version 330\nout vec4 fragColor;\n" + fragment
    return vertex, fragment


def photo_page(width: int, viewport_height: int) -> np.ndarray:
    image = Image.open(PHOTO).convert("RGBA")
    page_height = viewport_height * 2
    scale = width / image.width
    resized = image.resize((width, max(page_height, round(image.height * scale))), Image.Resampling.LANCZOS)
    if resized.height < page_height:
        expanded = Image.new("RGBA", (width, page_height), (21, 38, 48, 255))
        expanded.paste(resized, (0, 0))
        resized = expanded
    return np.asarray(resized.crop((0, 0, width, page_height)), dtype=np.uint8).copy()


def ice_page(width: int, viewport_height: int) -> np.ndarray:
    page_height = viewport_height * 2
    y, x = np.mgrid[0:page_height, 0:width]
    wave = np.sin(x / 12.0) * 22 + np.cos(y / 19.0) * 18
    array = np.empty((page_height, width, 4), dtype=np.uint8)
    array[..., 0] = np.clip(42 + x * 0.45 + wave, 0, 255)
    array[..., 1] = np.clip(102 + y * 0.16 + wave, 0, 255)
    array[..., 2] = np.clip(142 + (x + y) * 0.11 + wave, 0, 255)
    array[..., 3] = 255
    return array


def directional_page(width: int, viewport_height: int) -> np.ndarray:
    page_height = viewport_height * 2
    y = np.arange(page_height, dtype=np.float32)[:, None]
    ratio = y / (page_height - 1)
    array = np.empty((page_height, width, 4), dtype=np.uint8)
    array[..., 0] = np.broadcast_to(np.clip(255 * (1 - ratio), 0, 255), (page_height, width))
    array[..., 1] = 24
    array[..., 2] = np.broadcast_to(np.clip(255 * ratio, 0, 255), (page_height, width))
    array[..., 3] = 255
    return array


@dataclass
class Frame:
    name: str
    pixels: np.ndarray


class MesaRenderer:
    def __init__(self, width: int, height: int, dpr: float = 1.0):
        self.width = width
        self.height = height
        self.dpr = dpr
        self.ctx = moderngl.create_standalone_context(backend="egl")
        vertex, fragment = desktop_glsl(*load_shader_sources())
        self.program = self.ctx.program(vertex_shader=vertex, fragment_shader=fragment)
        vertices = np.array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1], dtype="f4")
        self.vbo = self.ctx.buffer(vertices.tobytes())
        self.vao = self.ctx.simple_vertex_array(self.program, self.vbo, "a_position")
        self.targets = [self._target(), self._target(), self._target()]

    def _target(self):
        texture = self.ctx.texture((self.width, self.height), 4, dtype="f1")
        texture.filter = (moderngl.LINEAR, moderngl.LINEAR)
        texture.repeat_x = False
        texture.repeat_y = False
        return texture, self.ctx.framebuffer([texture])

    def texture(self, pixels: np.ndarray):
        # Match WebGL's typed-array upload: row zero remains texture row zero.
        contiguous = np.ascontiguousarray(pixels)
        texture = self.ctx.texture((pixels.shape[1], pixels.shape[0]), 4, contiguous.tobytes(), dtype="f1")
        texture.filter = (moderngl.LINEAR, moderngl.LINEAR)
        texture.repeat_x = False
        texture.repeat_y = False
        return texture

    def draw(self, source, framebuffer, mode, rect, radius, state):
        framebuffer.use()
        self.ctx.viewport = (0, 0, self.width, self.height)
        source.use(location=0)
        if hasattr(self, "nav_texture"):
            self.nav_texture.use(location=1)
        uniforms = {
            "u_input": 0,
            "u_navContent": 1,
            "u_navRect": state.get("nav_rect", (0, 0, 1, 1)),
            "u_active": state.get("active", 0),
            "u_lift": state.get("lift", 1),
            "u_resolution": (self.width, self.height),
            "u_texel": (1 / self.width, 1 / self.height),
            "u_dpr": self.dpr,
            "u_backgroundScale": (state.get("background_scale_x", 1.0), state.get("background_scale_y", 1.0)),
            "u_backgroundOffset": (state.get("background_offset_x", 0.0), state.get("background_offset_y", 0.0)),
            "u_rect": rect,
            "u_radius": radius,
            "u_refraction": state["refraction"],
            "u_blur": state["blur"],
            "u_tint": state["tint"],
            "u_plain": 1.0 if state["plain"] else 0.0,
            "u_mode": mode,
        }
        for name, value in uniforms.items():
            if name in self.program:
                self.program[name].value = value
        self.vao.render(moderngl.TRIANGLES)

    def draw_scissored(self, source, framebuffer, mode, rect, radius, state):
        x, top, width, height = rect
        scissor_y = max(0, math.floor(self.height - top - height))
        self.ctx.scissor = (max(0, math.floor(x)), scissor_y, math.ceil(width), math.ceil(height))
        try:
            self.draw(source, framebuffer, mode, rect, radius, state)
        finally:
            self.ctx.scissor = None

    def render(self, page: np.ndarray, *, logical_width=None, logical_height=None,
               scroll_y=0, active=0.0, press=0.0, nav_y=None,
               refraction=1.0, blur=1.0, tint=0.14, plain=False, lift=1.0, lens_x=None, lens_dy=0, ink=None) -> np.ndarray:
        logical_width = float(logical_width or page.shape[1])
        logical_height = float(logical_height or page.shape[0])
        if scroll_y + self.height > logical_height:
            raise AssertionError("fixture page is too short for requested scroll")
        source = self.texture(page)
        base_tex, base_fbo = self.targets[0]
        dock_tex, dock_fbo = self.targets[1]
        out_tex, out_fbo = self.targets[2]
        state = {"refraction": refraction, "blur": blur, "tint": tint, "plain": plain, "lift": lift}
        background = dict(state)
        scale_x = page.shape[1] / logical_width
        scale_y = page.shape[0] / logical_height
        viewport_x = self.width * scale_x
        viewport_y = self.height * scale_y
        origin_x = max(0.0, (page.shape[1] - viewport_x) * 0.5)
        origin_top_y = scroll_y * scale_y
        background.update(
            background_scale_x=viewport_x / page.shape[1],
            background_scale_y=viewport_y / page.shape[0],
            background_offset_x=origin_x / page.shape[1],
            background_offset_y=origin_top_y / page.shape[0],
        )
        self.draw(source, base_fbo, 0.0, (0, 0, 1, 1), 0, background)
        nav_y = self.height - 92 if nav_y is None else nav_y
        grow = lift * 3
        nav = (16.0 - grow, float(nav_y) - grow * .5, float(self.width - 32) + grow * 2, 64.0 + grow)
        self.draw(base_tex, dock_fbo, 1.0, (0, 0, 1, 1), 0, state)
        dock_state = dict(state, refraction=.2, blur=1.8)
        self.draw_scissored(base_tex, dock_fbo, 2.0, nav, 32.0, dock_state)
        if ink is not None:
            self.nav_texture = self.texture(ink)
        self.draw(dock_tex, base_fbo, 4.0 if ink is not None else 1.0, (0, 0, 1, 1), 0, dict(state, nav_rect=nav, active=active))
        self.draw(base_tex, out_fbo, 1.0, (0, 0, 1, 1), 0, state)
        if lift > .001 and not plain:
            head = 16 + (self.width - 32) / 4 * (active + .5) if lens_x is None else lens_x
            lag = press * 65
            geometry_script = "const f=require(process.argv[1]).lensGeometry;process.stdout.write(JSON.stringify(f(...JSON.parse(process.argv[2]))))"
            shape = json.loads(subprocess.check_output(['node', '-e', geometry_script,
                str(RENDERER.parent / 'lens-spring.js'), json.dumps([self.width,nav_y,active,lift,head,lag])], text=True))
            lens_width, lens_height = shape['width'], shape['height']
            lens = (shape['x'], shape['y'], lens_width, lens_height)
            # Full-frame test draw retains the soft shadow beyond the shape.
            self.draw(base_tex, out_fbo, 3.0, lens, lens_height / 2, dict(state, refraction=1.7 * lift, blur=0))
        if ink is not None:
            self.nav_texture.release()
            del self.nav_texture
        raw = np.frombuffer(out_fbo.read(components=4, alignment=1), dtype=np.uint8)
        source.release()
        return np.flipud(raw.reshape(self.height, self.width, 4)).copy()

    def background(self, page: np.ndarray, *, logical_width=None, logical_height=None, scroll_y=0) -> np.ndarray:
        logical_width = float(logical_width or page.shape[1])
        logical_height = float(logical_height or page.shape[0])
        source = self.texture(page)
        _base_tex, base_fbo = self.targets[0]
        scale_x = page.shape[1] / logical_width
        scale_y = page.shape[0] / logical_height
        viewport_x = self.width * scale_x
        viewport_y = self.height * scale_y
        origin_x = max(0.0, (page.shape[1] - viewport_x) * 0.5)
        state = {
            "refraction": 0.0, "blur": 0.0, "tint": 0.0, "plain": True,
            "background_scale_x": viewport_x / page.shape[1],
            "background_scale_y": viewport_y / page.shape[0],
            "background_offset_x": origin_x / page.shape[1],
            "background_offset_y": scroll_y * scale_y / page.shape[0],
        }
        self.draw(source, base_fbo, 0.0, (0, 0, 1, 1), 0, state)
        raw = np.frombuffer(base_fbo.read(components=4, alignment=1), dtype=np.uint8)
        source.release()
        return np.flipud(raw.reshape(self.height, self.width, 4)).copy()

    def close(self):
        for texture, framebuffer in self.targets:
            framebuffer.release()
            texture.release()
        self.vao.release()
        self.vbo.release()
        self.program.release()
        self.ctx.release()


def changed_pixels(left: np.ndarray, right: np.ndarray, tolerance=1) -> int:
    return int(np.count_nonzero(np.any(np.abs(left.astype(np.int16) - right.astype(np.int16)) > tolerance, axis=2)))


def save(frame: Frame) -> None:
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    Image.fromarray(frame.pixels, "RGBA").save(ARTIFACTS / f"{frame.name}.png")


def main() -> int:
    subprocess.run(["node", str(HERE / "lifecycle.test.cjs")], check=True)
    renderer = MesaRenderer(WIDTH, HEIGHT)
    print("Mesa vendor:", renderer.ctx.info.get("GL_VENDOR"))
    print("Mesa renderer:", renderer.ctx.info.get("GL_RENDERER"))
    print("OpenGL version:", renderer.ctx.info.get("GL_VERSION"))
    try:
        photo = photo_page(WIDTH, HEIGHT)
        ice = ice_page(WIDTH, HEIGHT)
        frames = []
        for active in range(4):
            pixels = renderer.render(photo, active=float(active))
            frames.append(Frame(f"photo-active-{active}", pixels))
        middle = Frame("photo-active-1-5", renderer.render(photo, active=1.5))
        pressed = Frame("photo-pressed", renderer.render(photo, active=1.0, press=0.65))
        plain = Frame("photo-plain", renderer.render(photo, active=1.0, plain=True,
                                                     refraction=0.0, blur=0.0, tint=0.0))
        background = Frame("photo-background", renderer.background(photo))
        scrolled = Frame("photo-scroll-120", renderer.render(photo, scroll_y=120, active=1.0))
        ice_frame = Frame("ice-active-1", renderer.render(ice, active=1.0))
        for frame in [*frames, middle, pressed, plain, background, scrolled, ice_frame]:
            assert np.all(frame.pixels[..., 3] == 255), f"{frame.name}: output alpha is not fully opaque"
            save(frame)

        # Every discrete selection and the midpoint must produce a distinct image.
        for left, right in zip(frames, frames[1:]):
            assert changed_pixels(left.pixels, right.pixels) > 120, f"{left.name}/{right.name}: selection lens did not move"
        assert changed_pixels(frames[1].pixels, middle.pixels) > 120, "fractional active position produced no intermediate state"
        assert changed_pixels(frames[1].pixels, pressed.pixels) > 80, "press state produced no visible deformation"
        assert changed_pixels(frames[1].pixels, plain.pixels) > 500, "effect-off/plain comparison is visually identical"
        assert changed_pixels(frames[1].pixels, scrolled.pixels) > WIDTH * HEIGHT * 0.25, "scroll did not change sampled background"
        assert changed_pixels(frames[1].pixels, ice_frame.pixels) > WIDTH * HEIGHT * 0.25, "different backdrops produced same output"

        plain_delta = np.abs(plain.pixels.astype(np.int16) - background.pixels.astype(np.int16))
        assert int(plain_delta.max()) <= 1, "plain mode is not a full-frame identity copy of the sampled backdrop"

        directional = directional_page(WIDTH, HEIGHT)
        direction_frame = renderer.render(directional, active=0.0, plain=True,
                                          refraction=0.0, blur=0.0, tint=0.0)
        assert float(direction_frame[:12, :, 0].mean()) > float(direction_frame[-12:, :, 0].mean()) + 80
        assert float(direction_frame[-12:, :, 2].mean()) > float(direction_frame[:12, :, 2].mean()) + 80

        # Shader must leave the page outside the dock exactly untouched, allowing one
        # byte for driver interpolation/rounding. Compare full vs effect-off there.
        outside = np.ones((HEIGHT, WIDTH), dtype=bool)
        outside[max(0, NAV_Y - 34):min(HEIGHT, NAV_Y + 100), :] = False
        outside_delta = np.abs(frames[1].pixels.astype(np.int16) - plain.pixels.astype(np.int16))
        assert int(outside_delta[outside].max()) <= 1, "glass changed pixels outside its bounding region"

        # End states must keep their lenses wholly on-screen and must not create a
        # suspicious opaque black block at either edge of the dock.
        for frame in (frames[0], frames[3]):
            nav_crop = frame.pixels[NAV_Y:NAV_Y + 64, 16:WIDTH - 16, :3]
            assert nav_crop.size and float(nav_crop.std()) > 4.0, f"{frame.name}: dock collapsed to a flat color block"
            assert not np.any(np.all(nav_crop == 0, axis=2)), f"{frame.name}: black clipped pixels in dock"

        # Exercise the actual GLSL at a second framebuffer size (resize-equivalent).
        resized = MesaRenderer(180, 312)
        try:
            resized_frame = resized.render(photo_page(180, 312), active=3.0)
            assert resized_frame.shape == (312, 180, 4)
            assert np.all(resized_frame[..., 3] == 255)
        finally:
            resized.close()

        # Execute the real scene builder and feed all three production backdrops
        # into the actual shader at the page's 375x650/navY=528 contract.
        scene_env = dict(os.environ)
        runtime_modules = scene_env.get("CODEX_PRIMARY_RUNTIME_NODE_MODULES")
        if runtime_modules and not scene_env.get("NODE_PATH"):
            scene_env["NODE_PATH"] = runtime_modules
        subprocess.run(["node", str(HERE / "scene.test.cjs")], check=True, env=scene_env)
        scene_renderer = MesaRenderer(375, 650)
        try:
            ink = np.array(Image.open(ARTIFACTS / "nav-content.png").convert("RGBA"))
            for mode in ("photo", "grid", "ice"):
                scene_path = ARTIFACTS / "scenes" / f"{mode}.png"
                meta = json.loads((ARTIFACTS / "scenes" / f"{mode}.json").read_text())
                scene = np.asarray(Image.open(scene_path).convert("RGBA"), dtype=np.uint8).copy()
                rendered = []
                for active in range(4):
                    pixels = scene_renderer.render(
                        scene,
                        logical_width=meta["logicalWidth"],
                        logical_height=meta["logicalHeight"],
                        active=float(active),
                        nav_y=528,
                    )
                    frame = Frame(f"scene-{mode}-active-{active}", pixels)
                    assert np.all(pixels[..., 3] == 255)
                    save(frame)
                    rendered.append(frame)
                scene_plain = scene_renderer.render(
                    scene,
                    logical_width=meta["logicalWidth"],
                    logical_height=meta["logicalHeight"],
                    active=1.0,
                    nav_y=528,
                    plain=True,
                    refraction=0.0,
                    blur=0.0,
                    tint=0.0,
                )
                scene_background = scene_renderer.background(
                    scene,
                    logical_width=meta["logicalWidth"],
                    logical_height=meta["logicalHeight"],
                )
                assert int(np.abs(scene_plain.astype(np.int16) - scene_background.astype(np.int16)).max()) <= 1, \
                    f"{mode}: plain pipeline changed or vertically flipped the sampled scene"
                for left, right in zip(rendered, rendered[1:]):
                    assert changed_pixels(left.pixels, right.pixels) > 200, \
                        f"{mode}: endpoint lenses are not visually distinct"
                effect_delta = np.abs(rendered[1].pixels.astype(np.int16) - scene_plain.astype(np.int16))
                assert int(np.count_nonzero(np.any(effect_delta > 4, axis=2))) > 1000, \
                    f"{mode}: liquid effect is too weak to alter the navigation materially"
            scene_path = ARTIFACTS / "scenes" / "photo.png"
            meta = json.loads((ARTIFACTS / "scenes" / "photo.json").read_text())
            photo_pixels = np.array(Image.open(scene_path).convert("RGBA"))
            args = dict(logical_width=meta['logicalWidth'], logical_height=meta['logicalHeight'], nav_y=528, active=1, ink=ink)
            idle = scene_renderer.render(photo_pixels, **args, lift=0)
            held = scene_renderer.render(photo_pixels, **args, lift=1)
            dragged = scene_renderer.render(photo_pixels, **args, lift=1, lens_x=185, lens_dy=-6)
            stretched = scene_renderer.render(photo_pixels, **args, lift=1, lens_x=270, press=1)
            surge = scene_renderer.render(photo_pixels, **args, lift=1, lens_x=270, press=-.35)
            for name, pixels in [('nav-stretch',stretched), ('nav-surge',surge), ('nav-rest',idle), ('nav-held',held), ('nav-drag',dragged)]:
                save(Frame(name,pixels))
            assert changed_pixels(idle,held) > 1000, 'press must visibly lift the lens'
            assert changed_pixels(held,dragged) > 1000, 'lens must follow intermediate touch position'
            # Compare the ink contribution with and without a lens: sampling must warp it.
            no_ink_idle = scene_renderer.render(photo_pixels, **dict(args, ink=None), lift=0)
            no_ink_drag = scene_renderer.render(photo_pixels, **dict(args, ink=None), lift=1, lens_x=185, lens_dy=-6)
            idle_ink = idle.astype(float) - no_ink_idle.astype(float)
            drag_ink = dragged.astype(float) - no_ink_drag.astype(float)
            assert np.abs(idle_ink[528:592] - drag_ink[528:592]).sum() > 10000, 'icons must participate in the refracted surface'
        finally:
            scene_renderer.close()
        print("PASS Mesa EGL shader compile/draw/pixel checks; PNGs:", ARTIFACTS)
    finally:
        renderer.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
