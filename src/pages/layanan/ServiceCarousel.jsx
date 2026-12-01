import { useState } from "react";
import ArrowRight from "@spectrum-icons/workflow/ArrowRight";
import Btn from "../../components/ui/Btn.jsx";
import CarouselArrow from "../../components/ui/CarouselArrow.jsx";
import { SERVICES } from "../../data/services.js";
import "./ServiceCarousel.css";

export default function ServiceCarousel() {
  const [index, setIndex] = useState(0);
  const maxIndex = SERVICES.length - 1;

  const goPrev = () => {
    setIndex((i) => Math.max(0, i - 1));
  };

  const goNext = () => {
    setIndex((i) => Math.min(maxIndex, i + 1));
  };

  return (
    <section className="svc-carousel">
      <div className="container">
        <div
          className="svc-carousel__track"
          style={{ transform: `translateX(calc(-${index} * (100% + 20px)))` }}
        >
          {SERVICES.map((s) => (
            <article className="svc-slide" key={s.tag}>
              <div className="svc-slide__card">
                <span className="svc-slide__tag">{s.tag}</span>
                <h2 className="svc-slide__title">{s.title}</h2>
                <p className="svc-slide__desc">{s.description}</p>
                <h3 className="svc-slide__tech-title">{s.techTitle}</h3>
                <ul className="svc-slide__chips">
                  {s.techs.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>

              <Btn to="/daftar" UNSAFE_className="svc-slide__cta" icon={<ArrowRight />} iconEnd>
                Bergabung
              </Btn>

              <div className="svc-slide__art" aria-hidden="true" />
            </article>
          ))}
        </div>

        <div className="svc-carousel__nav">
          <CarouselArrow dir="prev" label="Layanan sebelumnya" onPress={goPrev} isDisabled={index === 0} />
          <CarouselArrow dir="next" label="Layanan berikutnya" onPress={goNext} isDisabled={index === maxIndex} />
        </div>
      </div>
    </section>
  );
}