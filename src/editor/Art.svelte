<script lang="ts">
  import { defaults, type CardInput } from '../renderer/config';
  import { scene } from '../renderer/scene';
  import { svgSource } from './svg-source';
  let {
    config,
    index = 0,
    interactive = true,
    stack = false,
    alt = '',
  }: { config: CardInput; index?: number; interactive?: boolean; stack?: boolean; alt?: string } = $props();
  // The desktop library and compact picker share designs. Only build the
  // scene when its thumbnail first enters the visible part of a picker.
  let ready = $state(false);
  function observe(image: HTMLImageElement) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      ready = true;
      observer.disconnect();
    });
    observer.observe(image);
    return () => observer.disconnect();
  }
</script>

<img
  {@attach observe}
  {@attach ready ? svgSource(scene(config, index, interactive, stack).svg) : undefined}
  style:aspect-ratio={'auto ' + (config.width ?? defaults.width) + ' / ' + (config.height ?? defaults.height)}
  {alt}
  draggable="false"
/>
