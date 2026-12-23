import { mount } from './mount';

const { app } = mount(document.getElementById('game') as HTMLElement);

if (import.meta.env.DEV) (window as unknown as { snow: typeof app }).snow = app;
