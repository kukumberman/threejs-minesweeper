import "./style.css";
import App from "./App";

const container = document.querySelector<HTMLDivElement>("#app")!;

const app = new App();

app.create(window.innerWidth, window.innerHeight, window.devicePixelRatio);
app.mount(container);
app.start();

window.addEventListener("resize", () => {
  app.setSize(window.innerWidth, window.innerHeight);
});

app.canvas.addEventListener("mousemove", (evt) => {
  app.setMousePosition(evt.offsetX, evt.offsetY);
});

app.canvas.addEventListener("wheel", (evt) => {
  app.handleMouseWheel(evt);
});

app.canvas.addEventListener("contextmenu", (evt) => {
  evt.preventDefault();
});

app.canvas.addEventListener("mousedown", (evt) => {
  app.handleMouseDown(evt);
});

app.canvas.addEventListener("mouseup", (evt) => {
  app.handleMouseUp(evt);
});

document.addEventListener("keydown", (evt) => {
  app.handleKeyDown(evt);
});

document.addEventListener("keyup", (evt) => {
  app.handleKeyUp(evt);
});
