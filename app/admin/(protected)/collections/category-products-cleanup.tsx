"use client";

import { useState } from "react";

export type CategoryProduct = { id: string; name: string; status: string; categoryId: string };

/**
 * "Delete all products" for one category. One click opens a confirmation (permanent deletion can't be
 * undone); the work then runs product by product through the same DELETE route as the single-product
 * button, so photos are cleaned up the same way, past orders keep their records, and no single request
 * grows too large for the Worker. The category itself is kept.
 */
export function CategoryProductsCleanup({
  categoryName,
  products,
  onDone,
}: {
  categoryName: string;
  products: CategoryProduct[];
  onDone: (message: string) => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState("");
  const visible = products.filter((product) => product.status !== "archived").length;

  async function run(mode: "delete" | "hide") {
    const targets = mode === "delete" ? products : products.filter((product) => product.status !== "archived");
    let done = 0;
    const failed: string[] = [];
    for (const [index, product] of targets.entries()) {
      setWorking(`${mode === "delete" ? "Deleting" : "Hiding"} ${index + 1} of ${targets.length}: ${product.name}`);
      const response = await fetch(`/api/admin/products/${product.id}${mode === "delete" ? "?permanent=true" : ""}`, { method: "DELETE" }).catch(() => null);
      if (response?.ok) done++;
      else failed.push(product.name);
    }
    setWorking("");
    setOpen(false);
    const verb = mode === "delete" ? "deleted" : "hidden";
    await onDone(
      failed.length
        ? `${done} product${done === 1 ? "" : "s"} ${verb} from ${categoryName}, but these could not be: ${failed.join(", ")}. Please try again.`
        : `${done} product${done === 1 ? "" : "s"} ${verb} from ${categoryName}.`,
    );
  }

  const count = products.length;

  return (
    <>
      <button type="button" className="category-delete-products" disabled={!count} onClick={() => setOpen(true)}>
        Delete all products ({count})
      </button>
      {open && (
        <div className="bulk-modal" role="dialog" aria-modal="true" aria-label={`Delete all products in ${categoryName}`}>
          <div className="bulk-modal-box">
            <h2>
              Delete all {count} product{count === 1 ? "" : "s"} in {categoryName}?
            </h2>
            <ul>
              {products.slice(0, 8).map((product) => (
                <li key={product.id}>{product.name}</li>
              ))}
              {count > 8 && <li>…and {count - 8} more</li>}
            </ul>
            <p>
              <strong>Delete permanently</strong> removes these products, their variants, stock and photos. It cannot be undone. Past orders keep their details, and the category stays.
            </p>
            <p className="bulk-muted">Not sure? “Only hide them” takes them off the website and you can publish them again later.</p>
            {working && (
              <p role="status">
                <strong>{working}</strong>
                <br />
                <small>Please keep this page open.</small>
              </p>
            )}
            <div className="bulk-actions">
              <button type="button" className="bulk-secondary" disabled={!!working} onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button type="button" className="bulk-secondary" disabled={!!working || !visible} onClick={() => run("hide")}>
                Only hide them
              </button>
              <button type="button" className="category-delete-confirm" disabled={!!working} onClick={() => run("delete")}>
                Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
