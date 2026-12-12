<script lang="ts">
  import type { CardInput } from '../renderer/config';
  import { scene } from '../renderer/scene';
  let {
    config,
    index = 0,
    interactive = true,
    stack = false,
    alt = '',
  }: { config: CardInput; index?: number; interactive?: boolean; stack?: boolean; alt?: string } = $props();
  let url = $derived(
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(scene(config, index, interactive, stack).svg),
  );
</script>

<img src={url} {alt} draggable="false" />
