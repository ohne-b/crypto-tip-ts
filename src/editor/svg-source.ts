// An attachment owns one preview URL. Replacing the artwork or removing the
// image releases the previous blob, including large multi-wallet stacks.
export function svgSource(svg: string) {
  return (image: HTMLImageElement) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    image.src = url;
    return () => URL.revokeObjectURL(url);
  };
}
