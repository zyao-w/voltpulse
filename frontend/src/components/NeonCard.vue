<script setup lang="ts">
defineProps<{ title?: string; subtitle?: string }>()
</script>

<template>
  <section class="neon-card">
    <header v-if="title || $slots.action" class="nc-head">
      <div>
        <h3 v-if="title" class="nc-title">{{ title }}</h3>
        <p v-if="subtitle" class="nc-sub">{{ subtitle }}</p>
      </div>
      <slot name="action" />
    </header>
    <slot />
  </section>
</template>

<style scoped>
.neon-card {
  position: relative;
  padding: 18px 18px 16px;
  background: linear-gradient(160deg, rgba(16, 25, 43, 0.88) 0%, rgba(9, 15, 27, 0.92) 100%);
  border: 1px solid var(--line);
  border-radius: 16px;
  box-shadow: 0 12px 32px -18px rgba(0, 0, 0, 0.75);
  transition: border-color 0.18s, box-shadow 0.18s;
}
.neon-card:hover {
  border-color: rgba(0, 240, 255, 0.32);
  box-shadow: 0 14px 36px -18px rgba(0, 0, 0, 0.85), 0 0 24px -12px rgba(0, 240, 255, 0.25);
}
.nc-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}
.nc-title { margin: 0; font-size: 0.95rem; font-weight: 600; letter-spacing: 0.04em; color: #fff; }
.nc-sub { margin: 2px 0 0; font-size: 0.75rem; color: var(--faint); }
</style>
