import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import router from "./router";
import { useAuthStore } from "@/stores/auth.store";
import { installNumberInputWheelGuard } from "@/utils/numberInputWheelGuard";

import "@fontsource/fraunces/400.css";
import "@fontsource/fraunces/500.css";
import "@fontsource/fraunces/600.css";
import "@fontsource/inter-tight/400.css";
import "@fontsource/inter-tight/500.css";
import "@fontsource/inter-tight/600.css";
import "@fontsource/inter-tight/700.css";
import "@fontsource/jetbrains-mono/400.css";

import "@/styles/main.scss";

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);
// Tras un despliegue, una pestaña antigua puede pedir un módulo que ya no existe.
router.onError((error, to) => {
  if (!/dynamically imported module|module script|loading chunk|preload CSS/i.test(error.message)) return;
  const key = "cb:ultimo-reintento";
  if (Date.now() - Number(sessionStorage.getItem(key) || 0) < 60000) return;
  sessionStorage.setItem(key, String(Date.now()));
  window.location.replace(router.resolve(to.fullPath).href);
});
app.use(router);

installNumberInputWheelGuard();

const authStore = useAuthStore(pinia);

(async () => {
  await Promise.all([authStore.bootstrap(), router.isReady()]);
  app.mount("#app");
})();
