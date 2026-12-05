# images

A Claude Mod that draws pictures right in the terminal transcript:

- **Reads.** When Claude runs `Read` on a PNG, JPEG, GIF or WebP, the
  picture shows under the row.
- **Show an image.** Claude can call the mod's `show_image` tool to draw an
  image file for you without reading it itself. See [show_image](#show_image).
- **MCP tools.** Image blocks in an MCP tool's result (browser screenshots,
  charts) show under its row.
- **Pastes.** Images you paste or drag into a prompt show under that prompt.
- **Mermaid.** A `mermaid` code block in Claude's reply draws as its
  diagram. Click `▸ mermaid source` under the diagram to show the source for
  copying; click it again to hide the source.

In a collapsed group (`Read 3 files`, `Called shots`), the pictures sit side
by side under the line.

![Claude reads a latency chart and a fractal, which draw under the Read line; a click hides the fractal and its caption shows it again; a pasted sunset draws under its prompt; /images off and on.](docs/demo.gif)

It draws through Claude Code's own terminal `Image` element, which speaks the
kitty graphics protocol. That works in kitty and Ghostty, and in alacritree
with one more variable (see [alacritree](#alacritree)). Other terminals get
the `alt` text (`photo.png · 800×800`), unless that variable forces images on.

Click a picture's caption (`▾ photo.png · 800×800`) to hide it. The caption
stays (`▸ photo.png · 800×800`); click it again to show the picture. A
drag over a picture selects transcript text as it does anywhere else. A
picture hidden under a group's line stays
hidden on its own row in the ctrl+o transcript. The mouse wheel still scrolls
over a picture.

## Requirements

- Claude Code with function hooks. Built and tested on 2.1.282. Switch them
  on in `~/.claude/settings.json`:

  ```json
  { "env": { "CLAUDE_CODE_ENABLE_FUNCTION_HOOKS": "1" } }
  ```

- A terminal that speaks the kitty graphics protocol (tested in kitty 0.48.2)
- For clicks: Claude Code's fullscreen layout, which is where the terminal
  reports them. `/images` works in either layout.

## Install

In Claude Code:

```
/plugin marketplace add AbysmalBiscuit/claude-mod-images
/plugin install images@claude-mod-images
```

Or load a clone for one session only:

```sh
claude --plugin-dir /path/to/claude-mod-images
```

### alacritree

alacritree draws kitty images in its panes, in WSL and on Windows, but Claude
Code turns its images on only for a terminal it knows by name. Switch them on
next to function hooks in `~/.claude/settings.json`:

```json
{
  "env": {
    "CLAUDE_CODE_ENABLE_FUNCTION_HOOKS": "1",
    "CLAUDE_CODE_FORCE_TERMINAL_IMAGES": "1"
  }
}
```

Without the second variable, pictures fall back to their `alt` text. The
variable applies to every terminal `claude` runs in: inside tmux, and in
terminals without the kitty graphics protocol, where a picture prints as rows
of boxes.

WSL and Windows keep separate `~/.claude` directories, so install the plugin
and set these variables in each one that runs `claude`.

## Mermaid diagrams

The mod draws a reply's `mermaid` code blocks with the
[mermaid CLI](https://github.com/mermaid-js/mermaid-cli), `mmdc`, which
must be on `PATH`:

```sh
bun add -g @mermaid-js/mermaid-cli
```

Each diagram draws once per session, in the dark theme on a transparent
background. While `mmdc` runs, and when it fails, the block shows its source
with a dim line under it that says why. A block still streaming, or quoted
inside another code block, stays as text.

## Use

- **Click a picture's caption** to hide it; click it again to show it.
- **Click `⤢ expand`** beside a caption to grow the picture or diagram to the
  chat window, past _Picture height_; click `⤡ shrink` to fit it back.
- **Click `▸ mermaid source`** under a diagram to show its source; click it
  again to hide the source.
- **`/images off`** stops every picture for the session, **`/images on`**
  brings them back, and a bare **`/images`** flips between the two. It is the
  way to hide pictures on the main screen, where clicks don't reach them,
  and before you share your screen.
- **Picture height:** `/config` has a _Picture height_ row (`maxRows`, 2 to
  256, default 20): the most rows a picture takes, its caption included. A
  short terminal gives a picture half its height at most. In settings:

  ```json
  { "pluginConfigs": { "images@claude-mod-images": { "options": { "maxRows": 12 } } } }
  ```

## show_image

The mod registers a tool, `mcp__images__show_image`, that takes one `path`.
It draws the file under the call's row, as a `Read` row draws, and answers
the model with text alone: `Drew chart.png (800×600 PNG) for the user under
this call. The image was not sent to you.` So showing a chart or a screenshot
spends no context on pixels, and you see the file as it is on disk, not a
re-encoded copy.

Ask for it in plain words ("show me chart.png"). The tool reads the type from
the file's bytes, not its name. A missing file, a file over 4 MiB (the most
`$.fs.read` reads), a type it does not draw, or one that does not decode is
answered with text that says why, and nothing draws. Under `/images off` the
answer says that the picture was not drawn.

The row reads the file again when it draws after a restart, so a file that
changed since shows as it is now, and a file that is gone draws nothing.

## What it draws, and what it doesn't

| The image is                               | Drawn as                                                                   |
| ------------------------------------------ | -------------------------------------------------------------------------- |
| PNG                                        | the PNG as it is, or decoded and shrunk when it is over its share of 2 MiB |
| JPEG                                       | decoded (jpeg-js), shrunk to fit                                           |
| GIF                                        | its first frame (omggif), shrunk to fit                                    |
| WebP, lossy or lossless                    | decoded (ts-webp, @nktkas/webp), shrunk to fit                             |
| BMP: 1, 4, 8, 16, 24 or 32-bit             | decoded by the mod, shrunk to fit                                          |
| RLE-compressed BMP                         | a dim line saying so                                                       |
| any other type                             | a dim line: `a.tiff not drawn: no decoder for image/tiff here`             |
| 1, 2 or 4-bit grayscale PNG over its share | a dim line saying so                                                       |

WebP arrives from every source: a paste, `Read`, an MCP tool. BMP is the one
format beyond it worth a decoder: Windows tools (Paint, older screenshot
tools) save it, and `show_image` is the only way to show one, since the
Messages API takes PNG, JPEG, GIF and WebP alone. Its decoder is short enough
to write in the mod, so it adds no vendored file. A WebP draws its first
frame, as a GIF does.

Note that `Read` re-encodes large images before the model sees them. A 645 KB
PNG arrives as JPEG. The mod draws what the model saw, not the file on disk.

Known limits:

- **Pasted images are found by the prompt's text.** A prompt row carries only
  its text (`[Image #1] what is this?`). The mod finds the latest message in
  the conversation with that exact text and draws its images. Two prompts
  with identical text both show the later one's images. After a compaction
  drops a paste from the conversation, its prompt draws no picture.
- **MCP images by URL** (`source.type: 'url'`) are not fetched. Only base64
  image blocks draw.

## Develop

```sh
bun install
bun run verify    # typecheck, check formatting, validate, run the tests
bun run vendor    # rebuild hooks/vendor from node_modules
```

`types/claude-code/` holds the plugin API types that Claude Code wrote out
(its first line names the version). Claude Code ships them only inside its
binary, so they are committed here. The tests and the validator run the
Claude Code that `package.json` pins as a devDependency, so CI and local runs
use the same engine. After a Claude Code update, bump that pin.

`hooks/vendor/` holds the decoders, bundled as ES modules with their licenses
on top. It's committed, because a hooks module can only import the plugin's
own files.

## License

MIT, see [LICENSE](LICENSE). The decoders bundled in `hooks/vendor/` keep
their own licenses, printed at the top of each file: jpeg-js (Apache-2.0 and
BSD-3-Clause), omggif (MIT), fast-png, fflate and iobuffer (MIT), ts-webp and
@nktkas/webp (MIT).
