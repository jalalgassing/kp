import ArrowRight from "@spectrum-icons/workflow/ArrowRight";
import Btn from "../../../components/ui/Btn.jsx";
import handshake from "../../../assets/images/mockup/jabat-tangan.png";

export default function JoinBanner() {
  return (
    <section className="lyj">
      <div className="container">
        <div className="lyj__box">
          <div className="lyj__copy">
            <h2>Bersama Parakarsa, wujudkan koperasi yang lebih maju dan terhubung.</h2>
            <Btn tone="white" to="/daftar" UNSAFE_className="lyj__btn" icon={<ArrowRight />} iconEnd>
              Daftar Sekarang
            </Btn>
          </div>
          <img className="lyj__photo" src={handshake} alt="" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
