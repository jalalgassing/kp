import { Accordion, Disclosure, DisclosurePanel, DisclosureTitle } from "@adobe/react-spectrum";
import { FAQS } from "../../../data/faqs.js";
import "./Faq.css";

const DEFAULT_OPEN = 0;

export default function Faq() {
  return (
    <section className="section faq">
      <div className="container faq__layout">
        <div className="faq__intro">
          <h2>
            Punya Pertanyaan?
            <br />
            Kami Punya Jawabannya.
          </h2>
          <p>
            Temukan informasi yang Anda butuhkan tentang Parakarsa, layanan kami, dan
            cara memulai perjalanan bersama kami.
          </p>
        </div>

        {/* Spectrum <Accordion>: bisa dibuka lewat klik, keyboard, dan sentuh (bukan hover) */}
        <Accordion className="faq__list" defaultExpandedKeys={[String(DEFAULT_OPEN)]}>
          {FAQS.map((item, i) => (
            <Disclosure id={String(i)} key={item.question}>
              <DisclosureTitle>{item.question}</DisclosureTitle>
              <DisclosurePanel>
                {item.answer.split("\n\n").map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </DisclosurePanel>
            </Disclosure>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
