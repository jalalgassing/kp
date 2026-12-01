import { Accordion, Disclosure, DisclosurePanel, DisclosureTitle, Item, TabList, TabPanels, Tabs } from "@adobe/react-spectrum";
import { SERVICE_FAQS } from "../../../data/serviceFaqs.js";

export default function ServiceFaq() {
  return (
    <section className="section lyn-faq">
      <div className="container">
        <div className="lyn-faq__head">
          <p className="lyn-eyebrow">Seputar layanan</p>
          <h2>Pertanyaan yang sering diajukan</h2>
        </div>

        {/* Spectrum <Tabs> untuk kategori + <Accordion> untuk pertanyaan */}
        <Tabs aria-label="Kategori pertanyaan" UNSAFE_className="lyn-faq__tabs">
          <TabList>
            {SERVICE_FAQS.map((g) => (
              <Item key={g.tab}>{g.tab}</Item>
            ))}
          </TabList>
          <TabPanels>
            {SERVICE_FAQS.map((g) => (
              <Item key={g.tab}>
                <Accordion UNSAFE_className="lyn-faq__list" defaultExpandedKeys={["0"]}>
                  {g.items.map((it, i) => (
                    <Disclosure id={String(i)} key={it.q}>
                      <DisclosureTitle>{it.q}</DisclosureTitle>
                      <DisclosurePanel>
                        <p>{it.a}</p>
                      </DisclosurePanel>
                    </Disclosure>
                  ))}
                </Accordion>
              </Item>
            ))}
          </TabPanels>
        </Tabs>
      </div>
    </section>
  );
}
