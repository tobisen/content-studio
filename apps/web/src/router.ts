import { createRouter, createWebHistory } from 'vue-router'
import { moduleDefinitions } from '@content-studio/core'
export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'overview',
      component: () => import('./views/DashboardView.vue'),
      meta: { title: 'Overview' },
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('./views/SettingsView.vue'),
      meta: { title: 'Settings' },
    },
    {
      path: '/studio',
      name: 'studio',
      component: () => import('./views/VoiceStudioView.vue'),
      meta: { title: 'Studio' },
    },
    {
      path: '/studio/media',
      name: 'media',
      component: () => import('./views/MediaStudioView.vue'),
      meta: { title: 'Media Studio' },
    },
    {
      path: '/library',
      name: 'library',
      component: () => import('./views/LibraryView.vue'),
      meta: { title: 'Library' },
    },
    {
      path: '/content',
      name: 'content',
      component: () => import('./views/ContentEngineView.vue'),
      meta: { title: 'Content Engine' },
    },
    {
      path: '/economy',
      name: 'economy',
      component: () => import('./views/EconomyView.vue'),
      meta: { title: 'Economy' },
    },
    ...moduleDefinitions
      .filter(
        (module) => !['overview', 'settings', 'studio', 'economy', 'library'].includes(module.id),
      )
      .map((module) => ({
        path: `/${module.id}`,
        name: module.id,
        component: () => import('./views/ModuleView.vue'),
        meta: { title: module.name },
      })),
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('./views/NotFoundView.vue'),
      meta: { title: 'Page not found' },
    },
  ],
  scrollBehavior: () => ({ top: 0 }),
})
router.afterEach((to) => {
  document.title = `${String(to.meta.title)} · Content Studio`
})
