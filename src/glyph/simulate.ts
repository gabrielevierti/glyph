import { LINKS, imageCost, pageCost, textCost, utf8Length, wireBytes, type LinkProfile } from "./link.js";
import { NATIVE_SCROLL, nativeListScroll, nativeScrollRange } from "./native.js";

/**
 * Glasses that are not there.
 *
 * `SimulatedGlasses` stands in for the Even Hub bridge. It accepts the same
 * calls the runtime makes — create a page, rebuild it, update an image, update
 * a text — applies the rules the real thing applies, and makes each call take
 * as long as the link says it would. What you read back from `levels` is what
 * would be lit at that moment: old tiles until new ones land, one at a time.
 *
 * It exists because the browser preview lies by omission. A canvas shows every
 * frame the moment it is painted; the glasses show about six tiles a second.
 * Anything tuned against the canvas alone is tuned for a display nobody owns.
 * With this beside it, the difference is on screen while the design is still
 * being made — and it is the real transport code that is being exercised, not
 * a model of it.
 *
 * What it knows comes from Even's documentation, from the official simulator,
 * and from a probe run on real glasses (docs/TRANSPORT.md). It is a model: the
 * rules are the published ones, the timing is the measured one, and where
 * neither says, the comment says so.
 */

/** The part of the Even Hub bridge that Glyph uses. `SimulatedGlasses.bridge` and the real bridge both fit. */
export interface BridgeLike {
  // The page and update classes belong to the SDK, which this file must not
  // import; they are plain data, and are read here by field name.
  /* eslint-disable @typescript-eslint/no-explicit-any */
  createStartUpPageContainer(page: any): Promise<any>;
  rebuildPageContainer(page: any): Promise<boolean>;
  updateImageRawData(update: any): Promise<any>;
  textContainerUpgrade(update: any): Promise<boolean>;
  onEvenHubEvent(handler: (event: any) => void): () => void;
  /* eslint-enable @typescript-eslint/no-explicit-any */
}

export type SimulatedGesture = "tap" | "double-tap" | "scroll-up" | "scroll-down" | "long-press";

export interface SimulatedContainer {
  kind: "image" | "text" | "list";
  id: number;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Stacking order; larger is in front. */
  z: number;
  /** Receives input. Exactly one container on a page does. */
  capture: boolean;
  /** Image containers: one level per pixel, or null while still empty. */
  levels: Uint8Array | null;
  /** Text containers: what they say, and how brightly (0 to 4). */
  content: string;
  brightness: number;
  /** Text containers and lists: the box round them. */
  border: number;
  borderColor: number;
  radius: number;
  padding: number;
  /** Lists: the rows, how wide each is (undefined: the full width; 0: fitted to its words), and whether the one in focus is boxed. */
  items: string[];
  itemWidth?: number;
  focusBox: boolean;
  /** The container that takes input: how far the glasses have scrolled it, in pixels, and which row of a list is in focus. */
  scroll: number;
  focus: number;
}

/**
 * One thing that happened on the glasses: an update that crossed the link —
 * or, `native`, something the glasses did by themselves in answer to a swipe
 * (a text scrolled, a list's focus moved), which crossed nothing and took no
 * time.
 */
export interface SimulatedUpdate {
  kind: "image" | "text" | "page" | "native";
  /** Container id; 0 for a page. */
  id: number;
  name: string;
  /** When the call was made and when it took effect, on the simulation's clock. */
  sentAt: number;
  landedAt: number;
  /** Packed Gray4 size, and size on the wire. Zero for anything but an image. */
  bytes: number;
  wireBytes: number;
}

export interface SimulatedGlassesOptions {
  /** The link to simulate. Default `LINKS.g2`. Can be changed at any time. */
  link?: LinkProfile;
  /** Milliseconds, from any fixed point. Defaults to `performance.now()`. */
  clock?: () => number;
  /**
   * Step time by hand: nothing lands until `advance()` is called. For a film
   * or a test, where the clock is not the wall clock.
   */
  manual?: boolean;
  /**
   * Refuse what the glasses refuse: more than four image containers, an image
   * over 288×144, a page without exactly one input container. Default true —
   * the official simulator lets some of these through, and that is how a
   * layout that cannot work gets shipped.
   */
  strict?: boolean;
  /** Turn an encoded image into gray bytes. Defaults to the browser's own decoder. */
  decode?: (bytes: Uint8Array) => Promise<{ width: number; height: number; gray: Uint8Array }>;
  /**
   * Draw a text container's words: return one level per pixel, `width` by
   * `height`, zero where nothing is lit. `nativeTextPainter()` makes one that
   * sets text the way the glasses do. Without it, text containers hold their
   * text but show nothing.
   */
  paintText?: (text: {
    content: string; brightness: number; width: number; height: number;
    border: number; borderColor: number; radius: number; padding: number;
    /** How far the glasses have scrolled it, in pixels. */
    scroll?: number;
    /** Set for a list: its rows, and which is in focus. */
    list?: { items: readonly string[]; itemWidth?: number; focusBox?: boolean; focus: number };
  }) => Uint8Array | null;
}

/** Limits a page has to keep to. From the Even Hub display documentation. */
export const PAGE_LIMITS = {
  width: 576,
  height: 288,
  images: 4,
  others: 8,
  image: { minWidth: 20, maxWidth: 288, minHeight: 20, maxHeight: 144 }
} as const;

interface Operation {
  landAt: number;
  run(): void;
  /** Set for things that occupy the link, as opposed to a touch on its way back. */
  crossing?: SimulatedCrossing;
}

/** Something on the link right now. */
export interface SimulatedCrossing {
  kind: "image" | "text" | "page";
  name: string;
  /** When it started crossing and when it will land. */
  startedAt: number;
  landAt: number;
  /** Bytes on the wire; zero for anything but an image. */
  wireBytes: number;
}

const PNG = [137, 80, 78, 71];

async function browserDecode(bytes: Uint8Array): Promise<{ width: number; height: number; gray: Uint8Array }> {
  if (typeof createImageBitmap !== "function") throw new Error("no image decoder");
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart]));
  const { width, height } = bitmap;
  const canvas = typeof OffscreenCanvas !== "undefined"
    ? new OffscreenCanvas(width, height)
    : Object.assign(document.createElement("canvas"), { width, height });
  const ctx = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error("no 2d context");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close?.();
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const gray = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
    gray[i] = Math.round(rgba[j] * 0.299 + rgba[j + 1] * 0.587 + rgba[j + 2] * 0.114);
  }
  return { width, height, gray };
}

/** Field lookup that forgives the SDK's two spellings of everything. */
function field(source: unknown, ...names: string[]): unknown {
  if (!source || typeof source !== "object") return undefined;
  const record = source as Record<string, unknown>;
  for (const name of names) if (record[name] !== undefined && record[name] !== null) return record[name];
  return undefined;
}
const num = (source: unknown, ...names: string[]): number | undefined => {
  const value = field(source, ...names);
  return value === undefined ? undefined : Number(value);
};

export class SimulatedGlasses {
  readonly width = PAGE_LIMITS.width;
  readonly height = PAGE_LIMITS.height;
  /** The link being simulated. Assign a different profile to change it mid-run. */
  link: LinkProfile;
  /** What is lit now, one level (0..15) per pixel. Updated in place. */
  readonly levels: Uint8Array;
  /** Goes up by one every time the picture changes. */
  version = 0;
  /** Everything that has crossed the link, oldest first. */
  readonly log: SimulatedUpdate[] = [];
  /** Calls that broke a rule of the platform. Should stay empty. */
  readonly violations: string[] = [];
  /** Called after the picture changes. */
  onChange?: (glasses: SimulatedGlasses) => void;

  private readonly clock: () => number;
  private readonly manual: boolean;
  private readonly strict: boolean;
  private readonly decode: NonNullable<SimulatedGlassesOptions["decode"]>;
  private readonly paintText: SimulatedGlassesOptions["paintText"];
  private page: SimulatedContainer[] | null = null;
  private queue: Operation[] = [];
  private freeAt = -Infinity;
  private imageInFlight = false;
  private handlers = new Set<(event: unknown) => void>();
  private decoding = new Set<Promise<unknown>>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: SimulatedGlassesOptions = {}) {
    this.link = options.link ?? LINKS.g2;
    this.clock = options.clock ?? (() => performance.now());
    this.manual = options.manual ?? false;
    this.strict = options.strict ?? true;
    this.decode = options.decode ?? browserDecode;
    this.paintText = options.paintText;
    this.levels = new Uint8Array(this.width * this.height);
  }

  /** The containers of the current page, back to front. Empty before a page exists. */
  get containers(): readonly SimulatedContainer[] { return this.page ?? []; }

  /** Is something crossing the link right now? */
  get busy(): boolean { return this.queue.length > 0; }

  /** When the link will next be free, on the simulation's clock. */
  get idleAt(): number { return Math.max(this.freeAt, this.clock()); }

  /**
   * When the next thing lands, or Infinity if nothing is on its way. With a
   * manual clock, this is the next moment worth advancing to.
   */
  get nextAt(): number { return this.queue.length > 0 ? this.queue[0].landAt : Infinity; }

  /** Resolves once no image handed over is still being decoded. Only encoded images take any time. */
  async settle(): Promise<void> {
    while (this.decoding.size > 0) await Promise.allSettled([...this.decoding]);
  }

  /** Forget the page and everything in flight, as if the app had just been opened. */
  reset(): void {
    this.page = null;
    this.queue = [];
    this.freeAt = -Infinity;
    this.imageInFlight = false;
    this.log.length = 0;
    this.violations.length = 0;
    this.levels.fill(0);
    this.version++;
    if (this.timer !== null) { clearTimeout(this.timer); this.timer = null; }
    this.onChange?.(this);
  }

  // ── time ───────────────────────────────────────────────────────────────────

  /**
   * Land everything that is due. With a manual clock this is how time passes;
   * otherwise it is called for you.
   */
  advance(now = this.clock()): void {
    while (this.queue.length > 0 && this.queue[0].landAt <= now) {
      this.queue.shift()!.run();
    }
    this.arm();
  }

  private arm(): void {
    if (this.manual) return;
    if (this.timer !== null) { clearTimeout(this.timer); this.timer = null; }
    if (this.queue.length === 0) return;
    const wait = Math.max(0, this.queue[0].landAt - this.clock());
    this.timer = setTimeout(() => { this.timer = null; this.advance(); }, wait);
  }

  /** What is crossing the link at this moment, or null if it is idle. */
  get crossing(): SimulatedCrossing | null {
    const now = this.clock();
    for (const operation of this.queue) {
      if (operation.crossing && operation.crossing.startedAt <= now) return operation.crossing;
    }
    return null;
  }

  /** Put an operation on the link. It starts when the link is free and lands `ms` later. */
  private cross(
    ms: number, issuedAt: number, what: Pick<SimulatedCrossing, "kind" | "name" | "wireBytes">,
    run: (landedAt: number) => void
  ): void {
    const startedAt = Math.max(issuedAt, this.freeAt);
    const landAt = startedAt + Math.max(0, ms);
    this.freeAt = landAt;
    this.schedule(landAt, () => run(landAt), { ...what, startedAt, landAt });
  }

  private schedule(landAt: number, run: () => void, crossing?: SimulatedCrossing): void {
    const operation: Operation = { landAt, run, crossing };
    let at = this.queue.length;
    while (at > 0 && this.queue[at - 1].landAt > landAt) at--;
    this.queue.splice(at, 0, operation);
    this.arm();
  }

  // ── the bridge ─────────────────────────────────────────────────────────────

  /** Hand this to `GlyphRuntime` as its `bridge`. */
  get bridge(): BridgeLike {
    return {
      createStartUpPageContainer: (page) => this.createPage(page, true),
      rebuildPageContainer: async (page) => (await this.createPage(page, false)) === 0,
      updateImageRawData: (update) => this.updateImage(update),
      textContainerUpgrade: (update) => this.updateText(update),
      onEvenHubEvent: (handler) => {
        this.handlers.add(handler);
        return () => { this.handlers.delete(handler); };
      }
    };
  }

  private parsePage(page: unknown): SimulatedContainer[] | string {
    const out: SimulatedContainer[] = [];
    const take = (list: unknown, kind: SimulatedContainer["kind"]): string | void => {
      if (!Array.isArray(list)) return;
      for (const c of list) {
        out.push({
          kind,
          id: num(c, "containerID", "Container_ID") ?? -1,
          name: String(field(c, "containerName", "Container_Name") ?? ""),
          x: num(c, "xPosition", "X_Position") ?? 0,
          y: num(c, "yPosition", "Y_Position") ?? 0,
          width: num(c, "width", "Width") ?? 0,
          height: num(c, "height", "Height") ?? 0,
          z: num(c, "zOrderIndex", "z_order_index") ?? NaN,
          capture: num(c, "isEventCapture", "Is_event_capture") === 1,
          levels: null,
          content: String(field(c, "content", "Content") ?? ""),
          brightness: num(c, "textColor", "Text_Color") ?? 4,
          border: num(c, "borderWidth", "Border_Width") ?? 0,
          borderColor: num(c, "borderColor", "Border_Color") ?? 15,
          radius: num(c, "borderRadius", "Border_Rdaius") ?? 0,
          padding: num(c, "paddingLength", "Padding_Length") ?? 0,
          items: [], focusBox: true, scroll: 0, focus: 0
        });
        if (kind === "list") {
          const made = out[out.length - 1];
          const rows = field(c, "itemContainer", "Item_Container");
          const names = field(rows, "itemName", "Item_Name");
          made.items = Array.isArray(names) ? names.map(String) : [];
          made.itemWidth = num(rows, "itemWidth", "Item_Width");
          made.focusBox = num(rows, "isItemSelectBorderEn", "Is_Item_Select_Border_En") !== 0;
          const count = num(rows, "itemCount", "Item_Count");
          if (count !== undefined && count !== made.items.length) return `list "${made.name}" says it has ${count} rows and names ${made.items.length}`;
        }
      }
    };
    for (const [kind, ...names] of [["list", "listObject", "List_Object"], ["text", "textObject", "Text_Object"], ["image", "imageObject", "Image_Object"]] as const) {
      const wrong = take(field(page, ...names), kind);
      if (wrong) return wrong;
    }

    if (out.length === 0) return "a page needs at least one container";
    const images = out.filter((c) => c.kind === "image");
    const limits = PAGE_LIMITS;
    if (this.strict) {
      if (images.length > limits.images) return `${images.length} image containers; the glasses take ${limits.images}`;
      if (out.length - images.length > limits.others) return `${out.length - images.length} text and list containers; the glasses take ${limits.others}`;
      if (out.filter((c) => c.capture).length !== 1) return "exactly one text or list container must capture input";
      if (images.some((c) => c.capture)) return "an image container cannot capture input";
    }
    for (const c of out) {
      if (c.x < 0 || c.y < 0 || c.x + c.width > limits.width || c.y + c.height > limits.height) {
        return `container "${c.name}" (${c.x},${c.y} ${c.width}×${c.height}) leaves the ${limits.width}×${limits.height} display`;
      }
      if (c.kind === "image") {
        const { minWidth, maxWidth, minHeight, maxHeight } = limits.image;
        // The upper bound is enforced by the official simulator as well as the
        // glasses; the lower one only by the documentation, so only when strict.
        if (c.width > maxWidth || c.height > maxHeight) return `image "${c.name}" is ${c.width}×${c.height}; the largest allowed is ${maxWidth}×${maxHeight}`;
        if (this.strict && (c.width < minWidth || c.height < minHeight)) return `image "${c.name}" is ${c.width}×${c.height}; the smallest allowed is ${minWidth}×${minHeight}`;
      }
    }
    // Stacking order is all or nothing, and unique.
    const withZ = out.filter((c) => Number.isFinite(c.z)).length;
    if (withZ !== 0 && withZ !== out.length) return "zOrderIndex must be set on every container or on none";
    if (this.strict) {
      for (const c of out) {
        if (c.kind === "image") continue;
        if (c.border < 0 || c.border > 5) return `text container "${c.name}" has a border of ${c.border}; the glasses draw 0 to 5`;
        if (c.radius < 0 || c.radius > 10) return `text container "${c.name}" has a corner radius of ${c.radius}; the glasses draw 0 to 10`;
        if (c.padding < 0 || c.padding > 32) return `text container "${c.name}" has padding of ${c.padding}; the glasses allow 0 to 32`;
        if (c.borderColor < 0 || c.borderColor > 15) return `text container "${c.name}" has a border level of ${c.borderColor}; there are 0 to 15`;
        if (c.content.length > 1000) return `text container "${c.name}" starts with ${c.content.length} characters; a page carries 1000 per container`;
        if (c.kind === "list") {
          if (c.items.length < 1 || c.items.length > 20) return `list "${c.name}" has ${c.items.length} rows; a list holds 1 to 20`;
          const long = c.items.find((item) => item.length > 64);
          if (long !== undefined) return `list "${c.name}" has a row of ${long.length} characters; a row holds 64`;
        }
      }
    }
    if (withZ === 0) out.forEach((c, index) => { c.z = index; });
    else if (new Set(out.map((c) => c.z)).size !== out.length) return "zOrderIndex values must be unique";
    if (new Set(out.map((c) => c.id)).size !== out.length) return "container ids must be unique";
    out.sort((a, b) => a.z - b.z);
    return out;
  }

  private async createPage(page: unknown, startup: boolean): Promise<number> {
    const issuedAt = this.clock();
    const parsed = this.parsePage(page);
    const refuse = (why: string): number => { this.violations.push(`${startup ? "create" : "rebuild"}: ${why}`); return 1; };
    if (typeof parsed === "string") return refuse(parsed);
    if (startup && this.page) return refuse("the start-up page already exists; use rebuildPageContainer");
    if (!startup && !this.page) return refuse("no page to rebuild; call createStartUpPageContainer first");

    const textBytes = parsed.reduce((sum, c) => sum + (c.kind === "text" ? utf8Length(c.content) : 0), 0);
    return new Promise<number>((resolve) => {
      this.cross(pageCost(this.link), issuedAt, { kind: "page", name: startup ? "create" : "rebuild", wireBytes: textBytes }, (landedAt) => {
        // A rebuilt page starts with every image container empty, even where
        // the layout did not change. (Checked against the official simulator.)
        this.page = parsed;
        this.log.push({ kind: "page", id: 0, name: startup ? "create" : "rebuild", sentAt: issuedAt, landedAt, bytes: textBytes, wireBytes: textBytes });
        this.composite();
        resolve(0);
      });
    });
  }

  private async updateImage(update: unknown): Promise<string> {
    const issuedAt = this.clock();
    const id = num(update, "containerID", "Container_ID");
    const name = String(field(update, "containerName", "Container_Name") ?? "");
    const target = this.page?.find((c) => c.kind === "image" && c.id === id && c.name === name);
    if (!target) {
      this.violations.push(`image update for "${name}" (${id}), which is not an image container on this page`);
      return "sendFailed";
    }
    if (this.imageInFlight) {
      // "No concurrent image sends." The real host's behaviour here is not
      // documented beyond that; failing loudly is the useful thing to do.
      this.violations.push(`image update for "${name}" while another image update was still crossing`);
      return "sendFailed";
    }
    this.imageInFlight = true;

    let levels: Uint8Array;
    const decode = this.toLevels(field(update, "imageData", "Image_Data"), target.width, target.height);
    this.decoding.add(decode);
    try {
      levels = await decode;
    } catch (error) {
      this.imageInFlight = false;
      return error instanceof SizeError ? "imageSizeInvalid" : "imageException";
    } finally {
      this.decoding.delete(decode);
    }
    // The page may have been rebuilt while the image was being decoded.
    if (!this.page?.includes(target)) { this.imageInFlight = false; return "sendFailed"; }

    const packed = pack(levels);
    const bytes = wireBytes(this.link, packed);
    const ms = imageCost(this.link, bytes, target.width * target.height);
    return new Promise<string>((resolve) => {
      this.cross(ms, issuedAt, { kind: "image", name: target.name, wireBytes: bytes }, (landedAt) => {
        this.imageInFlight = false;
        if (!this.page?.includes(target)) { resolve("sendFailed"); return; }
        target.levels = levels;
        this.log.push({ kind: "image", id: target.id, name: target.name, sentAt: issuedAt, landedAt, bytes: packed.length, wireBytes: bytes });
        this.composite();
        resolve("success");
      });
    });
  }

  private async toLevels(data: unknown, width: number, height: number): Promise<Uint8Array> {
    let bytes: Uint8Array;
    if (data instanceof Uint8Array) bytes = data;
    else if (data instanceof ArrayBuffer) bytes = new Uint8Array(data);
    else if (Array.isArray(data)) bytes = Uint8Array.from(data as number[]);
    else if (typeof data === "string") bytes = Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0));
    else throw new Error("no image data");

    const count = width * height;
    const levels = new Uint8Array(count);
    const encoded = bytes.length >= 4 && PNG.every((value, i) => bytes[i] === value);
    if (!encoded && bytes.length === count >> 1 && count % 2 === 0) {
      // Packed Gray4, two pixels to a byte, high nibble first.
      for (let i = 0; i < count; i += 2) { const b = bytes[i >> 1]; levels[i] = b >> 4; levels[i + 1] = b & 15; }
      return levels;
    }
    let gray: Uint8Array;
    if (!encoded && bytes.length === count) gray = bytes;
    else {
      const image = await this.decode(bytes);
      // The host scales and crops an image that does not fit. Glyph never
      // sends one, so here it is simply an error worth hearing about.
      if (image.width !== width || image.height !== height) throw new SizeError();
      gray = image.gray;
    }
    // Sixteen even steps, rounded: 0–8 is off, 9–25 is level 1, and so on.
    for (let i = 0; i < count; i++) levels[i] = Math.min(15, Math.round(gray[i] / 17));
    return levels;
  }

  private async updateText(update: unknown): Promise<boolean> {
    const issuedAt = this.clock();
    const id = num(update, "containerID", "Container_ID");
    const name = String(field(update, "containerName", "Container_Name") ?? "");
    const target = this.page?.find((c) => c.kind === "text" && c.id === id && c.name === name);
    if (!target) return false;
    const content = String(field(update, "content", "Content") ?? "");
    const offset = num(update, "contentOffset", "ContentOffset");
    const length = num(update, "contentLength", "ContentLength");
    const brightness = num(update, "textColor", "Text_Color");
    const textBytes = utf8Length(content);
    return new Promise<boolean>((resolve) => {
      this.cross(textCost(this.link, target.width * target.height), issuedAt, { kind: "text", name: target.name, wireBytes: textBytes }, (landedAt) => {
        if (!this.page?.includes(target)) { resolve(false); return; }
        target.content = offset !== undefined && length !== undefined
          ? target.content.slice(0, offset) + content + target.content.slice(offset + length)
          : content;
        if (brightness !== undefined) target.brightness = brightness;
        // New words start from the top, wherever the old ones had been scrolled to.
        // (Checked against the official simulator.)
        target.scroll = 0;
        this.log.push({ kind: "text", id: target.id, name: target.name, sentAt: issuedAt, landedAt, bytes: textBytes, wireBytes: textBytes });
        this.composite();
        resolve(true);
      });
    });
  }

  // ── input ──────────────────────────────────────────────────────────────────

  /**
   * A touch on the temple. It reaches the app after the link's input delay,
   * in the shape the real bridge reports it — including a tap arriving with no
   * event type at all, which is what a protobuf default looks like on the wire.
   *
   * Unless the glasses keep it. A swipe on a text that has further to scroll
   * moves the text a line, and a swipe on a list moves its focus; both happen
   * on the glasses, at once, and the app is not told. Returns whether the app
   * will hear of the touch.
   */
  input(gesture: SimulatedGesture): boolean {
    const capture = this.page?.find((c) => c.capture);
    if (!capture) return false;                // nothing is listening; the glasses ignore it too
    const swipe = gesture === "scroll-up" ? -1 : gesture === "scroll-down" ? 1 : 0;
    const now = this.clock();
    const moved = (): boolean => {
      this.log.push({ kind: "native", id: capture.id, name: capture.name, sentAt: now, landedAt: now, bytes: 0, wireBytes: 0 });
      this.composite();
      return false;
    };
    if (swipe !== 0 && capture.kind === "list") {
      // A list keeps every swipe, the ones at its ends included.
      const focus = Math.min(capture.items.length - 1, Math.max(0, capture.focus + swipe));
      if (focus === capture.focus) return false;
      capture.focus = focus;
      capture.scroll = nativeListScroll({
        name: capture.name, x: capture.x, y: capture.y, width: capture.width, height: capture.height,
        border: capture.border, padding: capture.padding, items: capture.items
      }, focus, capture.scroll);
      return moved();
    }
    if (swipe !== 0 && capture.kind === "text") {
      const range = nativeScrollRange(capture.content, {
        name: capture.name, x: capture.x, y: capture.y, width: capture.width, height: capture.height,
        border: capture.border, padding: capture.padding
      });
      const scroll = Math.min(range, Math.max(0, capture.scroll + swipe * NATIVE_SCROLL.step));
      if (scroll !== capture.scroll) { capture.scroll = scroll; return moved(); }
      // Nowhere further to go: this one is the app's.
    }
    const code = { tap: undefined, "scroll-up": 1, "scroll-down": 2, "double-tap": 3, "long-press": 9 }[gesture];
    const source = capture.kind === "list" && gesture === "tap"
      // The row in focus; a zero is left out, as a host leaves it out.
      ? { listEvent: { containerID: capture.id, containerName: capture.name, ...(capture.focus > 0 ? { currentSelectItemIndex: capture.focus } : {}) } }
      : swipe !== 0
        ? { textEvent: { containerID: capture.id, containerName: capture.name, eventType: code } }
        : { sysEvent: { eventType: code, eventSource: 1 } };
    this.schedule(now + this.link.inputMs, () => {
      for (const handler of [...this.handlers]) handler(source);
    });
    return true;
  }

  /**
   * Where the glasses have got to by themselves: how far the text or the list
   * that takes input has been scrolled, in pixels, and which row of a list is
   * in focus. The app cannot know either; a tool showing the two side by side
   * can pass this to `app.mirrorNative()`.
   */
  get native(): { scroll: number; focus: number } {
    const capture = this.page?.find((c) => c.capture);
    return { scroll: capture?.scroll ?? 0, focus: capture?.kind === "list" ? capture.focus : 0 };
  }

  // ── the picture ────────────────────────────────────────────────────────────

  /**
   * Redraw `levels` from the containers, back to front. An image container
   * covers what is behind it across its whole rectangle, lit or not; a text
   * container, or a list, covers only where it is lit. (All as the official
   * simulator draws them.)
   */
  private composite(): void {
    const out = this.levels;
    out.fill(0);
    for (const c of this.page ?? []) {
      if (c.kind === "image" && c.levels) {
        for (let row = 0; row < c.height; row++) {
          out.set(c.levels.subarray(row * c.width, (row + 1) * c.width), (c.y + row) * this.width + c.x);
        }
      } else if (c.kind !== "image" && this.paintText && (c.kind === "list" || c.content.trim() !== "" || c.border > 0)) {
        const words = this.paintText({
          content: c.content, brightness: c.brightness, width: c.width, height: c.height,
          border: c.border, borderColor: c.borderColor, radius: c.radius, padding: c.padding,
          scroll: c.scroll,
          ...(c.kind === "list" ? { list: { items: c.items, itemWidth: c.itemWidth, focusBox: c.focusBox, focus: c.focus } } : {})
        });
        if (!words) continue;
        for (let row = 0; row < c.height; row++) {
          const from = row * c.width, to = (c.y + row) * this.width + c.x;
          for (let x = 0; x < c.width; x++) if (words[from + x] !== 0) out[to + x] = words[from + x];
        }
      }
    }
    this.version++;
    this.onChange?.(this);
  }
}

class SizeError extends Error {}

function pack(levels: Uint8Array): Uint8Array {
  const packed = new Uint8Array((levels.length + 1) >> 1);
  for (let i = 0; i < levels.length; i += 2) packed[i >> 1] = (levels[i] << 4) | (levels[i + 1] ?? 0);
  return packed;
}
