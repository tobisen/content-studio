<script setup lang="ts">
import { ref } from 'vue'
import { useWorkspace } from '../stores/workspace'
import { demoBars, demoMetrics, demoProductions } from '../lib/demo'
import AppIcon from '../components/AppIcon.vue'
const workspace = useWorkspace()
const period = ref('14')
</script>
<template>
  <section class="page-heading">
    <div>
      <p class="eyebrow">YOUR CREATIVE WORKSPACE</p>
      <h1>Let’s tell a great story.</h1>
      <p class="page-description">
        A little perspective on
        <strong>{{ workspace.channel.name }}</strong>
        .
      </p>
    </div>
    <RouterLink to="/studio" class="button primary">
      <AppIcon name="studio" :size="18" />
      Explore the studio
    </RouterLink>
  </section>
  <div class="demo-notice" role="note">
    <span class="notice-icon"><AppIcon name="radio" :size="18" /></span>
    <p>
      <strong>You’re exploring demonstration data.</strong>
      Metrics, costs and productions are fictional. No accounts are connected.
    </p>
    <RouterLink to="/settings">View integrations</RouterLink>
  </div>
  <section aria-label="Demonstration channel metrics" class="metric-grid">
    <article v-for="metric in demoMetrics" :key="metric.label" class="card metric">
      <div class="metric-label">
        {{ metric.label }}
        <AppIcon :name="metric.icon" :size="18" />
      </div>
      <div class="metric-bottom">
        <strong>{{ metric.value }}</strong>
        <span :class="['metric-change', metric.change.startsWith('+') ? 'positive' : 'subtle']">
          {{ metric.change }}
        </span>
      </div>
      <p>{{ metric.note }}</p>
    </article>
  </section>
  <div class="dashboard-main-grid">
    <section class="card performance-card">
      <div class="section-header">
        <div>
          <h2>Channel momentum</h2>
          <p>Illustrative views over time</p>
        </div>
        <label class="period-control">
          <span class="sr-only">Sample period</span>
          <select v-model="period">
            <option value="14">Last 14 days</option>
            <option value="7">Last 7 days</option>
          </select>
          <AppIcon name="chevron" :size="14" />
        </label>
      </div>
      <div class="chart-key">
        <span class="legend-square"></span>
        Sample views
        <span class="badge neutral">Demo</span>
      </div>
      <div
        class="chart"
        role="img"
        :aria-label="`Fictional ${period}-day views chart with a generally increasing trend. Not actual analytics.`"
      >
        <div class="chart-labels">
          <span>12K</span>
          <span>8K</span>
          <span>4K</span>
          <span>0</span>
        </div>
        <div class="chart-plot">
          <div class="chart-lines">
            <i></i>
            <i></i>
            <i></i>
            <i></i>
          </div>
          <div class="chart-bars">
            <div
              v-for="(height, index) in demoBars.slice(-Number(period))"
              :key="index"
              class="chart-bar"
              :style="{ height: `${height}%` }"
            ></div>
          </div>
        </div>
      </div>
      <div class="chart-dates">
        <span>{{ period === '14' ? 'Day 1' : 'Day 8' }}</span>
        <span>Sample period</span>
        <span>Day 14</span>
      </div>
    </section>
    <section class="spotlight">
      <div class="spotlight-top">
        <span class="badge spotlight-badge">
          <AppIcon name="globe" :size="14" />
          CHANNEL SPOTLIGHT
        </span>
        <AppIcon name="leaf" :size="22" />
      </div>
      <div class="earth-art" aria-hidden="true">
        <div class="orbit orbit-one"></div>
        <div class="orbit orbit-two"></div>
        <div class="planet"><div></div></div>
        <span class="star star-one"></span>
        <span class="star star-two"></span>
      </div>
      <div class="spotlight-copy">
        <p class="eyebrow">NATURE HAS A STORY.</p>
        <h2>{{ workspace.channel.name }}</h2>
        <p>
          {{
            workspace.channel.kind === 'demo'
              ? 'A sample space to explore your next creative direction.'
              : 'Extraordinary places. Remarkable stories. A new perspective on our planet.'
          }}
        </p>
        <div class="spotlight-tags">
          <span>English</span>
          <span>Shorts & Reels</span>
          <span>Nature</span>
        </div>
      </div>
    </section>
  </div>
  <div class="dashboard-bottom-grid">
    <section class="card pipeline-card">
      <div class="section-header">
        <div>
          <h2>
            On the production desk
            <span class="badge neutral">Demo</span>
          </h2>
          <p>A preview of your creative pipeline</p>
        </div>
        <RouterLink to="/library" class="text-link">View library</RouterLink>
      </div>
      <div class="production-list">
        <RouterLink
          v-for="production in demoProductions"
          :key="production.id"
          to="/library"
          class="production-row"
        >
          <span class="production-thumb" :class="production.color">
            <AppIcon :name="production.icon" :size="24" />
          </span>
          <span class="production-title">
            <strong>{{ production.title }}</strong>
            <small>{{ production.detail }}</small>
          </span>
          <span class="stage" :class="{ review: production.stage === 'In review' }">
            {{ production.stage }}
          </span>
          <span class="progress-track" aria-hidden="true">
            <span :style="{ width: `${production.progress}%` }"></span>
          </span>
        </RouterLink>
      </div>
    </section>
    <section class="card next-card">
      <div class="section-header">
        <div>
          <h2>A good place to start</h2>
          <p>Build your creative foundation</p>
        </div>
        <AppIcon name="strategist" />
      </div>
      <ol class="next-list">
        <li>
          <span class="step-circle completed"><AppIcon name="check" :size="14" /></span>
          <div>
            <strong>Your workspace is ready</strong>
            <p>Extraordinary Earth is set up.</p>
          </div>
        </li>
        <li>
          <span class="step-circle">2</span>
          <div>
            <RouterLink to="/settings">Make yourself at home</RouterLink>
            <p>Explore themes and integrations.</p>
          </div>
        </li>
        <li>
          <span class="step-circle">3</span>
          <div>
            <RouterLink to="/studio">Discover the workflow</RouterLink>
            <p>See where your next story begins.</p>
          </div>
        </li>
      </ol>
      <p class="next-note">Live production opens in future milestones.</p>
    </section>
  </div>
</template>
