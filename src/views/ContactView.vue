<script setup lang="ts">
import { ref } from "vue";
import AppButton from "@/components/ui/AppButton.vue";
import AppInput from "@/components/ui/AppInput.vue";
import { useGsapReveal } from "@/composables/useGsapReveal";
import {
  WHATSAPP_DISPLAY,
  whatsappUrl,
  SUPPORT_EMAIL,
  SUPPORT_EMAIL_URL,
  OFFICES,
} from "@/config/contact";

useGsapReveal();

const form = ref({ nombre: "", email: "", telefono: "", mensaje: "" });

const buildWaMessage = (): string => {
  const lines = ["📦 *Hola Courier Box* — quiero hablar con un asesor."];
  if (form.value.nombre.trim()) lines.push(`👤 *Nombre:* ${form.value.nombre.trim()}`);
  if (form.value.email.trim()) lines.push(`✉️ *Email:* ${form.value.email.trim()}`);
  if (form.value.telefono.trim()) lines.push(`📱 *Teléfono:* ${form.value.telefono.trim()}`);
  if (form.value.mensaje.trim()) lines.push(`📝 *Mensaje:*\n${form.value.mensaje.trim()}`);
  lines.push("🚀 ¿Pueden ayudarme con mi envío?");
  return lines.join("\n");
};

const onSubmit = () => {
  const url = whatsappUrl(buildWaMessage());
  if (typeof window !== "undefined") {
    window.open(url, "_blank", "noopener,noreferrer");
  }
};

const waLink = whatsappUrl(
  "Hola Courier Box, quiero reportar una orden / consultar un envío 📦",
);
</script>

<template>
  <main class="contact">
    <div class="container contact__inner">
      <section class="contact__copy">
        <span class="eyebrow" data-reveal>Contacto</span>
        <h1 class="contact__title" data-reveal data-reveal-group>
          Escríbenos. <em>Respondemos en minutos.</em>
        </h1>
        <p class="contact__lead" data-reveal>
          Reporta tus órdenes por WhatsApp y un asesor filtra la información.
          Atención desde Ecuador, operación en USA, España y Ecuador.
        </p>

        <ul class="contact__channels" data-reveal-group>
          <li data-reveal>
            <strong>WhatsApp</strong>
            <a :href="waLink" target="_blank" rel="noopener">{{ WHATSAPP_DISPLAY }} (atención desde Ecuador)</a>
          </li>
          <li data-reveal>
            <strong>Email</strong>
            <a :href="SUPPORT_EMAIL_URL">{{ SUPPORT_EMAIL }}</a>
          </li>
        </ul>
      </section>

      <section class="contact__form-card">
        <form class="contact__form" @submit.prevent="onSubmit">
          <AppInput v-model="form.nombre" label="Nombre" autocomplete="name" placeholder="Tu nombre" />
          <AppInput v-model="form.email" label="Email" type="email" autocomplete="email" placeholder="tu@correo.com" />
          <AppInput v-model="form.telefono" label="Teléfono / WhatsApp" type="tel" autocomplete="tel" placeholder="+593..." />
          <div class="field">
            <label class="field__label" for="mensaje">Cuéntanos</label>
            <textarea
              id="mensaje"
              v-model="form.mensaje"
              rows="5"
              placeholder="¿Qué necesitas mover?"
            />
          </div>
          <AppButton type="submit" variant="primary" size="lg" block>
            Enviar por WhatsApp
          </AppButton>
          <p class="contact__sent contact__sent--hint">
            Al enviar abrimos WhatsApp con tu mensaje listo. Sin formularios ni esperas.
          </p>
        </form>
      </section>
    </div>

    <section class="offices container" data-reveal-group>
      <header class="offices__head">
        <span class="eyebrow" data-reveal>Nuestras direcciones</span>
        <h2 class="offices__title" data-reveal>
          Tres bodegas. <em>Una sola promesa.</em>
        </h2>
        <p class="offices__lead" data-reveal>
          Usa la dirección que corresponde a tu compra. Tu nombre con el patrón indicado
          permite que identifiquemos el paquete cuando ingresa a bodega.
        </p>
      </header>

      <div class="offices__grid">
        <article v-for="o in OFFICES" :key="o.id" class="office" data-reveal>
          <header class="office__head">
            <span class="office__flag">{{ o.flag }}</span>
            <div>
              <h3>{{ o.country }}</h3>
              <span v-if="o.badge" class="office__badge">{{ o.badge }}</span>
            </div>
          </header>
          <dl class="office__data">
            <div>
              <dt>Nombre</dt>
              <dd>{{ o.nombrePattern }}</dd>
            </div>
            <div>
              <dt>Dirección</dt>
              <dd>{{ o.direccion }}</dd>
            </div>
            <div>
              <dt>Ciudad</dt>
              <dd>{{ o.ciudad }}</dd>
            </div>
            <div>
              <dt>Estado / Provincia</dt>
              <dd>{{ o.estado }}</dd>
            </div>
            <div>
              <dt>Código postal</dt>
              <dd>{{ o.zipCode }}</dd>
            </div>
            <div v-if="o.apartamento">
              <dt>Apartamento</dt>
              <dd>{{ o.apartamento }}</dd>
            </div>
            <div>
              <dt>País</dt>
              <dd>{{ o.pais }}</dd>
            </div>
            <div>
              <dt>Teléfono</dt>
              <dd>{{ o.telefono }}</dd>
            </div>
          </dl>
          <p v-if="o.nota" class="office__note">{{ o.nota }}</p>
        </article>
      </div>
    </section>
  </main>
</template>

<style scoped lang="scss" src="./_contact-view.scss"></style>
