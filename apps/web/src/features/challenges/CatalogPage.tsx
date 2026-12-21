
import { Catalog } from "./Catalog";

export function CatalogPage() {
  return (
    <>
      <section className="hero-gradient relative isolate flex min-h-[clamp(17rem,28vw,21rem)] items-center overflow-hidden rounded-[1.45rem] text-(--sc-color-hero-text)
        [@media(max-width:38rem)]:min-h-0 [@media(max-width:38rem)]:rounded-[1.1rem]" aria-labelledby="inicio">
        <div className="relative z-1 p-[clamp(1.45rem,5.5vw,4.1rem)]">
          <h1 id="inicio" className="max-w-[18ch] wrap-anywhere text-[clamp(2.15rem,5vw,4.35rem)] font-[750] leading-[1.03] tracking-[-.065em]
            [@media(max-width:38rem)]:max-w-[15ch]">
            Entrena tu
            <br className="[@media(max-width:38rem)]:hidden" /> comunicación oral
          </h1>

          <p className="mt-[1.1rem] max-w-[38ch] text-[clamp(1rem,1.55vw,1.16rem)] leading-[1.55] text-(--sc-color-hero-text-muted)">
            Explora retos de 60 a 90 segundos
            para practicar cómo expresas tus ideas.
          </p>
        </div>

        <div className="hero-wave absolute -right-[1.5%] flex h-[135%] w-[48%] items-center justify-center gap-[clamp(.28rem,.8vw,.65rem)]
          [@media(max-width:38rem)]:-right-[20%] [@media(max-width:38rem)]:w-[85%] [@media(max-width:38rem)]:opacity-[.22]" aria-hidden="true">
          {Array.from({ length: 17 }, (_, index) => (
            <span key={index} className="flex-[0_0_clamp(.26rem,.8vw,.78rem)] rounded-full" />
          ))}
        </div>
      </section>

      <Catalog />
    </>
  );
}
