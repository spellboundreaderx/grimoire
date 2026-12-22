// What's typed in the search boxes, and a way for any page to ask for a redraw.
export const search = {};
let redraw = () => {};
export const setRender = (fn) => { redraw = fn; };
export const rerender = () => redraw();
