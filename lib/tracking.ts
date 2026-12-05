// Ad-pixel events (Meta + TikTok) for the storefront. The pixels themselves are only loaded after the
// visitor accepts analytics (app/analytics-consent.tsx), and they load a moment after the page — so an
// event fired right away waits briefly for them instead of being lost. Without consent nothing is sent,
// and tracking must never be able to break the shop, so every call is wrapped.
// No personal data (name, phone, email, address) is ever included — only product codes, names, values.

type Fbq = (command: string, event: string, params?: Record<string, unknown>, options?: Record<string, unknown>) => void;
type Ttq = { track: (event: string, params?: Record<string, unknown>) => void };
type Win = Window & { fbq?: Fbq; ttq?: Ttq };

export type TrackedItem = { sku: string; name: string; price: number; quantity: number };

const CURRENCY = "PKR";

function consented(): boolean {
  try {
    return localStorage.getItem("muse-cookie-choice") === "accepted";
  } catch {
    return false;
  }
}

/** Runs `send` once the pixel(s) exist (they load lazily), for up to ~12 seconds. */
function whenReady(send: (w: Win) => void) {
  if (typeof window === "undefined" || !consented()) return;
  let tries = 0;
  const attempt = () => {
    const w = window as Win;
    if (w.fbq || w.ttq) {
      try {
        send(w);
      } catch {
        /* never break the shop */
      }
      return;
    }
    if (++tries < 24) window.setTimeout(attempt, 500);
  };
  attempt();
}

function fire(event: { meta: string; tiktok: string }, items: TrackedItem[], value: number, extra: { eventId?: string } = {}) {
  whenReady((w) => {
    const contentIds = items.map((item) => item.sku);
    const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
    w.fbq?.(
      "track",
      event.meta,
      {
        content_ids: contentIds,
        content_name: items.map((item) => item.name).join(", "),
        content_type: "product",
        contents: items.map((item) => ({ id: item.sku, quantity: item.quantity, item_price: item.price })),
        num_items: quantity,
        value,
        currency: CURRENCY,
      },
      extra.eventId ? { eventID: extra.eventId } : undefined,
    );
    w.ttq?.track(event.tiktok, {
      contents: items.map((item) => ({ content_id: item.sku, content_type: "product", content_name: item.name, quantity: item.quantity, price: item.price })),
      value,
      currency: CURRENCY,
    });
  });
}

export const trackViewContent = (item: TrackedItem) => fire({ meta: "ViewContent", tiktok: "ViewContent" }, [item], item.price);
export const trackAddToCart = (item: TrackedItem) => fire({ meta: "AddToCart", tiktok: "AddToCart" }, [item], item.price * item.quantity);
export const trackInitiateCheckout = (items: TrackedItem[], value: number) => fire({ meta: "InitiateCheckout", tiktok: "InitiateCheckout" }, items, value);
/** `orderNumber` doubles as the event id, so a later server-side (Conversions API) copy can be de-duplicated against it. */
export const trackPurchase = (items: TrackedItem[], value: number, orderNumber: string) =>
  fire({ meta: "Purchase", tiktok: "Purchase" }, items, value, { eventId: orderNumber });
