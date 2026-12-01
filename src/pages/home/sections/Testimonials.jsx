import { useState } from "react";
import { TESTIMONIALS } from "../../../data/testimonials.js";
import CarouselArrow from "../../../components/ui/CarouselArrow.jsx";
import "./Testimonials.css";

export default function Testimonials() {
  const [index, setIndex] = useState(0);
  const maxIndex = TESTIMONIALS.length - 1;

  const goPrev = () => {
    setIndex((i) => Math.max(0, i - 1));
  };

  const goNext = () => {
    setIndex((i) => Math.min(maxIndex, i + 1));
  };

  return (
    <section className="section testimonials" id="testimoni">
      <div className="container">
        <div className="section-heading">
          <h2>
            Kata mereka
            <br />
            tentang <span className="testimonials__brand">Parakarsa</span>
          </h2>
        </div>

        <div className="testimonials__viewport">
          <div
            className="testimonials__track"
            style={{ transform: `translateX(calc(-${index} * (min(480px, 86vw) + 20px)))` }}
          >
            {TESTIMONIALS.map((t) => (
              <article className="testi-card" key={t.name}>
                <div className="testi-card__photo" aria-hidden="true" />
                <div className="testi-card__body">
                  <p className="testi-card__quote">&ldquo;{t.quote}&rdquo;</p>
                  <div className="testi-card__who">
                    <p className="testi-card__name">{t.name}</p>
                    <p className="testi-card__role">{t.role}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="testimonials__nav testimonials__nav--right">
          <CarouselArrow dir="prev" label="Testimoni sebelumnya" onPress={goPrev} isDisabled={index === 0} />
          <CarouselArrow dir="next" label="Testimoni berikutnya" onPress={goNext} isDisabled={index === maxIndex} />
        </div>
      </div>
    </section>
  );
}
