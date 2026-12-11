/* tslint:disable */
/* eslint-disable */

/**
 * Parses DOCX bytes into a Document AST, returned as plain JS objects
 * (blocks, paragraphs, inlines, tables, lists, notes, comments, sections).
 *
 * Returns a JS `Error` whose message describes why parsing failed (truncated file,
 * limit exceeded, unreadable part, ...).
 */
export function docx_to_ast(bytes: Uint8Array | number[]): any;

/**
 * Renders DOCX bytes as CommonMark with GitHub tables and footnotes.
 *
 * Uses the upstream defaults: pictures as package paths, math blocks emitted, no trim,
 * no ligature normalization. Use [`docx_to_markdown_with_options`] to shape the output.
 */
export function docx_to_markdown(bytes: Uint8Array | number[]): string;

/**
 * Renders DOCX bytes as Markdown within the options of a JS object.
 *
 * Missing fields take the defaults of [`docx_to_markdown_with_options`]'s documentation:
 * images embedded as base64, math blocks degraded to plain text, trimmed, ligatures
 * normalized.
 */
export function docx_to_markdown_with_options(bytes: Uint8Array | number[], options: any): string;

export function start(): void;

/**
 * The crate version, for diagnostics.
 */
export function version(): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly docx_to_ast: (a: number, b: number) => [number, number, number];
    readonly docx_to_markdown: (a: number, b: number) => [number, number, number, number];
    readonly docx_to_markdown_with_options: (a: number, b: number, c: any) => [number, number, number, number];
    readonly start: () => void;
    readonly version: () => [number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
