import { mount } from 'svelte';
import App from './App.svelte';
import { register } from './widget/button';
import './styles.css';

register();
mount(App, { target: document.getElementById('app')! });
