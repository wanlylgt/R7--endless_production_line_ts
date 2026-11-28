// 阶段 6：入口，挂载界面控制器。
import "./styles.css";
import { App } from "./ui/app";

const root = document.getElementById("app");
if (root) {
  new App(root);
}
