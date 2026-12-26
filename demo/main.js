import { mount } from 'svelte';
import Demo from './Demo.svelte';
const target = document.getElementById('app');
target.replaceChildren();
mount(Demo, { target });
