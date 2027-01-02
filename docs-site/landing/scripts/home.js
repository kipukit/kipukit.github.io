const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const all = (query) => [...document.querySelectorAll(query)];

const isStopped = (video) => video.nextElementSibling.classList.contains("stopped");
const play = (video) => video.play().catch(() => {});
const setStopped = (video, stopped) => {
  const button = video.nextElementSibling;
  button.classList.toggle("stopped", stopped);
  button.setAttribute("aria-label", stopped ? button.dataset.play : button.dataset.pause);
};

const visible = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting && !isStopped(target)) play(target);
    else target.pause();
  }
}, { threshold: 0.3 });

for (const video of all("video[data-clip]")) {
  const button = video.nextElementSibling;
  setStopped(video, still);
  button.hidden = false;
  button.addEventListener("click", () => {
    setStopped(video, !isStopped(video));
    if (isStopped(video)) video.pause();
    else play(video);
  });
  visible.observe(video);
}

const press = (button) => {
  for (const other of button.parentElement.children) other.setAttribute("aria-pressed", String(other === button));
};

for (const button of all("[data-show]")) {
  button.addEventListener("click", () => {
    const video = document.getElementById("battle-clip");
    press(button);
    video.poster = `/art/home/${button.dataset.show}.webp`;
    video.src = `/art/home/${button.dataset.show}.mp4`;
    video.setAttribute("aria-label", button.dataset.label);
    if (!isStopped(video)) play(video);
  });
}

for (const button of all("[data-pack]")) {
  button.addEventListener("click", () => {
    const swap = document.querySelector("[data-swap]");
    const on = button.dataset.pack === "on";
    press(button);
    swap.classList.toggle("on", on);
    swap.firstElementChild.setAttribute("aria-hidden", String(on));
    swap.lastElementChild.setAttribute("aria-hidden", String(!on));
  });
}

const player = document.querySelector("[data-player]");
if (player) {
  for (const opener of all("a[data-video]")) {
    opener.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      let frame = player.querySelector("iframe");
      if (!frame) {
        const url = new URL(opener.href);
        const id = url.searchParams.get("v") ?? url.pathname.split("/").filter(Boolean).pop();
        frame = document.createElement("iframe");
        frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1`;
        frame.title = player.dataset.title;
        frame.allow = "autoplay; encrypted-media; picture-in-picture";
        frame.allowFullscreen = true;
        player.replaceChildren(frame);
      }
      frame.focus({ preventScroll: true });
      player.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
    });
  }
}
