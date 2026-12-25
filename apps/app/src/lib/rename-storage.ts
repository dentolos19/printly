/**
 * Moves the cart to its new name, and removes the tokens that earlier releases left where scripts can read them.
 * Delete this file and its import after January 25, 2027, when anyone who still shops here has visited again.
 */
export function renameStorage() {
  try {
    const cart = localStorage.getItem("printly-cart");
    if (cart !== null && localStorage.getItem("printly.cart") === null) localStorage.setItem("printly.cart", cart);
    for (const key of ["printly-cart", "printly-theme", "accessToken", "refreshToken"]) localStorage.removeItem(key);
  } catch {
    // A browser that blocks storage has nothing to move.
  }
}
