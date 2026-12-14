import van from "vanjs-core";
import { helper } from "./helpers";
import confetti from "canvas-confetti";
van.add(document.body, helper(), confetti);
