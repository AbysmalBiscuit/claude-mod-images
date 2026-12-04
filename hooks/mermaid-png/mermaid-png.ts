import type { EngineInterface } from 'claude-code'

/**
 * A diagram drawn to a PNG, base64; or why mmdc drew none.
 */
export type MermaidPng = { base64: string } | { reason: string }

// The engine hands a child's stdout over as text, so the PNG crosses as base64.
const MMDC =
  'mmdc --quiet --input - --output - --outputFormat png --theme dark --backgroundColor transparent --scale 2 | base64 | tr -d "\\n"'

const MMDC_TIMEOUT_MS = 30_000

/**
 * Draws a mermaid diagram with the mermaid CLI (`mmdc`) on the host.
 *
 * @param $ the engine, for `$.process.run`
 * @param source the diagram's mermaid source
 * @returns the PNG, or the first line mmdc wrote to stderr
 */
export async function mermaidPng($: EngineInterface, source: string): Promise<MermaidPng> {
  try {
    const { stdout, stderr } = await $.process.run(['sh', '-c', MMDC], { stdin: source, timeoutMs: MMDC_TIMEOUT_MS })
    const base64 = stdout.trim()

    if (base64) {
      return { base64 }
    }

    return {
      reason:
        stderr
          .split('\n')
          .find((line) => line.trim())
          ?.trim() ?? 'mmdc drew nothing',
    }
  } catch (error) {
    return { reason: `mmdc did not run: ${error instanceof Error ? error.message : String(error)}` }
  }
}
