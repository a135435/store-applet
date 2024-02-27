import { createPinia } from "pinia";

export const stores = createPinia();

export const setupStores = app => {
  app.use(stores);
};
