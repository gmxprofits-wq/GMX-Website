"use strict";
const typefaces = [
  "Arial",
  "Anton",
  "Archivo Black",
  "Bangers",
  "Bebas Neue",
  "Lobster",
  "Montserrat",
  "Orbitron",
  "Oswald",
  "Pacifico",
  "Permanent Marker",
  "Playfair Display",
  "Space Mono",
  "Georgia",
  "Impact",
  "monospace",
];
const fontReady = Promise.all(
  typefaces
    .slice(1, 13)
    .map((name) =>
      document.fonts.load('900 25px "' + name + '"').catch(() => []),
    ),
);
let category = "speech";
function initCaptions() {
  for (const v of typefaces) $("typeface").add(new Option(v, v));
  for (const id of ["speech", "design", "animate", "fonts"])
    $(id).onclick = () => captionTab(id);
  const info = () => {
    $("modelInfo").textContent = {
      small:
        "Largest model. Try for difficult speech on a PC with plenty of memory. Slower on CPU.",
      base: "Default for everyday dialogue. Use Quality if words are missed.",
      tiny: "V4 model for faster processing on lower-memory devices.",
    }[$("engine").value];
  };
  $("engine").onchange = info;
  info();
  $("changeWords").onclick = () => {
    const find = $("findWords").value,
      replace = $("newWords").value;
    if (!find.trim() || !replace.trim())
      return say("Enter both the original and corrected text");
    const hits = cues().filter((c) => c.text.includes(find));
    if (!hits.length) return say("No matching captions. Check capitalization.");
    checkpoint();
    for (const c of hits) {
      c.text = c.text.replaceAll(find, () => replace);
      if (c.timings?.length !== c.text.trim().split(/\s+/).length)
        delete c.timings;
    }
    refresh();
    say("Updated " + hits.length + " captions · Ctrl+Z to undo");
  };
  $("oneCue").onclick = () => {
    if (selected?.kind !== "text")
      return say("Select a caption or title in the timeline");
    checkpoint();
    Object.assign(selected, captionStyle());
    time = Math.min(total(), selected.start + duration(selected) / 2);
    refresh();
    reveal(time);
  };
  fontReady.then(() => {
    if (!playing) draw();
  });
}
function captionTab(id) {
  category = id;
  $("subs").scrollTop = 0;
  previews = [];
  const speech = id === "speech";
  $("speechPanel").hidden = !speech;
  $("designPanel").hidden = speech;
  $("lines").hidden = !speech;
  for (const btn of $("capNav").children)
    btn.classList.toggle("active", btn.id === id);
  $("capGrid").replaceChildren();
  $("capDemo").replaceChildren();
  if (speech) return;
  const control = { design: "style", animate: "anim", fonts: "typeface" }[id],
    key = { design: "style", animate: "animation", fonts: "font" }[id];
  const demo = {
    kind: "text",
    text: "Make it yours",
    in: 0,
    out: 2.1,
    speed: 1,
    x: 50,
    y: 51,
    size: 20,
    color: "#ffffff",
    background: "Off",
  };
  function movie(g, p, options) {
    const w = g.canvas.width,
      h = g.canvas.height;
    g.drawImage(second, 0, 0, w, h);
    g.fillStyle = "#0c0d20a8";
    g.fillRect(0, 0, w, h);
    renderTitle({ ...demo, ...options }, p * 2.1, w, h, g);
  }
  const big = document.createElement("canvas");
  big.width = 410;
  big.height = 96;
  $("capDemo").append(big);
  const render = (g, p) => movie(g, p, { ...captionStyle(), size: 34 });
  previews.push({ el: big, render });
  render(big.getContext("2d"), 0.46);
  for (const option of $(control).options) {
    const value = option.value;
    card(
      $("capGrid"),
      value,
      () => {
        $(control).value = value;
        for (const b of $("capGrid").children)
          b.classList.toggle("active", b.textContent === value);
        render(big.getContext("2d"), 0.46);
      },
      (g, p) => {
        const target = { ...captionStyle(), [key]: value };
        if (id !== "animate") target.animation = "Rise";
        if (id === "fonts") target.style = "Subtitle";
        movie(g, p, target);
      },
    );
    $("capGrid").lastChild.classList.toggle(
      "active",
      $(control).value === value,
    );
  }
}
