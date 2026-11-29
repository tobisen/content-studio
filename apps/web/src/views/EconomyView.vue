<script setup lang="ts">
import MediaEconomy from '../components/MediaEconomy.vue'
import ContentEconomy from '../components/ContentEconomy.vue'
</script>
<template>
  <section class="page-heading">
    <div>
      <p class="eyebrow">COSTS & USAGE</p>
      <h1>Economy</h1>
      <p class="page-description">
        Local commitments, provider-reported usage and honest billing limits.
      </p>
    </div>
  </section>
  <ContentEconomy />
  <MediaEconomy />
</template>
