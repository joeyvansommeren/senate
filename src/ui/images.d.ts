// The offline build embeds PNGs as data URLs.
declare module '*.png' {
  const url: string;
  export default url;
}
