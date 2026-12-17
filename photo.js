/* ===== Chụp ảnh + chỉnh ảnh tự động (phong cách nhiếp ảnh gia) =====
   Chạy hoàn toàn trên máy: không gửi ảnh đi đâu. */

const $ = (s, r = document) => r.querySelector(s);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- 1. Thẻ dáng (hình que, vẽ bằng SVG) ---------- */
const POSES = {
  stand: { n: 'Đứng tự nhiên', tip: 'Dồn trọng lượng lên một chân, vai chéo khoảng 45°, cằm hơi hạ. Máy ngang ngực.',
    arms: [[[50, 38], [38, 64], [36, 88]], [[50, 38], [62, 64], [64, 88]]], legs: [[[50, 90], [45, 125], [44, 156]], [[50, 90], [55, 125], [56, 156]]] },
  hip: { n: 'Chống hông', tip: 'Khuỷu tay hơi tách khỏi thân để eo gọn. Chụp từ ngang hông, hơi chếch lên.',
    arms: [[[50, 38], [34, 60], [44, 86]], [[50, 38], [66, 60], [56, 86]]], legs: [[[50, 90], [42, 124], [44, 156]], [[50, 90], [58, 126], [62, 156]]] },
  wave: { n: 'Giơ tay chào', tip: 'Tay giơ cao tự nhiên, cười. Đặt người ở 1/3 khung, chừa phong cảnh bên cạnh.',
    arms: [[[50, 38], [64, 22], [70, 4]], [[50, 38], [38, 64], [36, 88]]], legs: [[[50, 90], [45, 125], [44, 156]], [[50, 90], [55, 125], [56, 156]]] },
  wide: { n: 'Dang tay đón gió', tip: 'Chụp từ thấp hướng lên, chừa nhiều trời. Hợp biển, đồi, đèo.',
    arms: [[[50, 38], [22, 44], [4, 50]], [[50, 38], [78, 44], [96, 50]]], legs: [[[50, 90], [40, 124], [36, 156]], [[50, 90], [60, 124], [64, 156]]] },
  walk: { n: 'Đi bộ', tip: 'Bước chậm, nhìn ra xa, chụp liên tiếp. Chừa khoảng trống phía trước người đi.',
    arms: [[[50, 38], [40, 62], [46, 84]], [[50, 38], [60, 60], [56, 80]]], legs: [[[50, 90], [38, 122], [28, 152]], [[50, 90], [62, 120], [72, 148]]] },
  sit: { n: 'Ngồi', tip: 'Máy ngang tầm mắt, ngồi lệch người, chân bắt chéo, nhìn ra cảnh.', head: [46, 20], body: [[46, 30], [46, 88]],
    arms: [[[46, 38], [58, 64], [76, 88]], [[46, 38], [52, 66], [70, 92]]], legs: [[[46, 88], [78, 90], [80, 138]], [[46, 88], [74, 100], [72, 140]]] },
  back: { n: 'Quay lưng nhìn xa', tip: 'Hợp cảnh đẹp: người ở 1/3 khung, ngẩng nhìn ra xa, chừa phong cảnh.', filled: true,
    arms: [[[50, 38], [40, 62], [38, 84]], [[50, 38], [60, 62], [62, 84]]], legs: [[[50, 90], [46, 125], [45, 156]], [[50, 90], [54, 125], [55, 156]]] },
  jump: { n: 'Nhảy', tip: 'Chụp liên tiếp hoặc hẹn giờ. Đứng thấp để chân trông dài hơn.', head: [50, 14], body: [[50, 24], [50, 76]],
    arms: [[[50, 32], [32, 14], [24, 0]], [[50, 32], [68, 14], [76, 0]]], legs: [[[50, 76], [34, 98], [40, 122]], [[50, 76], [66, 98], [60, 122]]] },
  couple: { n: 'Chụp đôi', tip: 'Tựa vai nhau, người cao đứng sau. Máy ngang tầm mắt, cách 2 m.', group: [[-20, 1, 0.92], [22, 1, 0.82]] },
  group3: { n: 'Nhóm 3 người', tip: 'Xếp hình chữ V, người cao ở giữa, vai chạm nhau. Cách máy 2–3 m.', group: [[-30, 0, 0.8], [0, 0, 0.92], [30, 0, 0.8]] },
};
function figure(p) {
  const pl = (pts, w) => '<polyline stroke-width="' + w + '" points="' + pts.map((q) => q.join(',')).join(' ') + '"/>';
  const h = p.head || [50, 20], body = p.body || [[50, 30], [50, 90]];
  return '<circle cx="' + h[0] + '" cy="' + h[1] + '" r="10" fill="currentColor" stroke="none"/>' +
    pl([[h[0], h[1] + 8], [body[0][0], body[0][1] + 4]], 7) + pl(body, 19) + p.arms.map((x) => pl(x, 8)).join('') + p.legs.map((x) => pl(x, 11)).join('');
}
function poseSvg(key) {
  const p = POSES[key];
  if (p.custom) return p.custom;
  if (p.group) return p.group.map(([dx, , s]) => '<g transform="translate(' + (50 + dx - 50 * s) + ',' + (156 * (1 - s)) + ') scale(' + s + ')">' + figure(POSES.stand) + '</g>').join('');
  return figure(p);
}
const poseBox = (key) => '<svg viewBox="0 0 100 160" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' + poseSvg(key) + '</svg>';

/* ---------- 1b. Thư viện dáng theo bối cảnh (kiểu thẻ lật: lưới 3x3 + hướng dẫn) ---------- */
POSES.face = { n: 'Cận mặt', tip: 'Cận mặt, nghiêng đầu.', custom: '<circle cx="50" cy="62" r="30" fill="currentColor" stroke="none"/><path d="M8 160 Q12 108 50 100 Q88 108 92 160 Z" fill="currentColor" stroke="none"/>' };
const SCENES = [
  { id: 'basic', n: 'Dáng cơ bản', ic: '🧍', c: ['#3b4358', '#1c2030'], tip: 'Dáng căn bản dùng được ở mọi nơi. Chọn nền sạch, ánh sáng mềm.', cards: [
    { pose: 'stand', n: 'Đứng tự nhiên', box: [1, 0, 2, 3], l: ['Dồn lực lên một chân', 'Vai chéo 45°, cằm hơi hạ', 'Máy ngang ngực'] },
    { pose: 'hip', n: 'Chống hông', box: [1, 0, 2, 3], l: ['Khuỷu tay tách khỏi thân cho eo gọn', 'Chụp từ ngang hông, hơi chếch lên'] },
    { pose: 'jump', n: 'Nhảy', box: [1, 0, 2, 3], l: ['Hẹn giờ hoặc chụp liên tiếp', 'Đứng thấp để chân trông dài'] },
    { pose: 'couple', n: 'Chụp đôi', box: [0, 0, 3, 3], l: ['Tựa vai nhau, người cao đứng sau', 'Máy ngang tầm mắt, cách 2 m'] },
    { pose: 'group3', n: 'Nhóm 3 người', box: [0, 0, 3, 3], l: ['Xếp hình chữ V', 'Người cao ở giữa, vai chạm nhau'] } ] },
  { id: "phuot", n: "Phượt / đường đèo", ic: "🏍️", c: ["#5a7a8a", "#1a2428"], tip: "Dừng ở điểm ngắm cảnh, đứng lệch một bên chừa núi, đèo. Ngược sáng nhẹ lúc 16–17h cho viền tóc đẹp. Mặc áo khoác màu nổi trên nền núi.", cards: [
    { pose: "stand", n: "Đứng cạnh xe máy", f: "ph1", box: [0, 0, 2, 3], l: ["Một tay đặt lên yên hoặc tay lái", "Quay mặt nhìn đèo phía xa", "Chừa núi và đường bên phải"] },
    { pose: "sit", n: "Ngồi nghỉ ven đường ngắm núi", f: "ph2", box: [0, 0, 2, 3], l: ["Ngồi trên tường đá, tay chống ra sau", "Mắt nhìn thung lũng", "Chụp từ thấp, chừa trời"] },
    { pose: "wide", n: "Dang tay trên đèo", f: "ph3", box: [1, 0, 2, 3], l: ["Dang hai tay đón gió ở đỉnh đèo", "Chụp từ phía sau", "Chừa trời và núi phía trên"] },
    { pose: "walk", n: "Đi bộ ba lô giữa núi", f: "ph4", box: [0, 0, 2, 3], l: ["Đeo ba lô, bước đều lên dốc", "Mắt nhìn phía trước", "Chừa đường mòn phía trước"] },
    { pose: "back", n: "Quay lưng ngắm thung lũng", f: "ph5", box: [0, 0, 2, 3], l: ["Đứng quay lưng ngắm cảnh", "Một tay cầm mũ", "Chừa thung lũng bên phải"] },
    { pose: "jump", n: "Chạy trên đường vắng", f: "ph6", box: [1, 0, 2, 3], l: ["Chạy bước dài, giang hai tay", "Chụp liên tiếp", "Đứng thấp, chụp hướng lên"] },
    { pose: "stand", n: "Dựa xe máy trên đèo (bên phải)", f: "mh0", box: [1, 0, 3, 3], l: ["Dựa nhẹ vào xe, tay đặt lên yên", "Nhìn núi xa", "Chừa núi và đường ở bên trái"] },
    { pose: "sit", n: "Ngồi tường đá ruộng bậc thang", f: "mh1", box: [1, 0, 3, 3], l: ["Ngồi nghiêng, đội mũ, đeo ba lô", "Nhìn ra ruộng bậc thang", "Chừa thung lũng ở bên trái"] },
    { pose: "wide", n: "Dang tay trên biển mây", f: "mh2", box: [1, 0, 3, 3], l: ["Quay lưng, dang tay đón gió", "Đứng ở giữa-phải khung", "Chừa biển mây ở bên trái và phía trên"] } ] },
  { id: "vlog", n: "Vlog du lịch", ic: "🧳", c: ["#6a5a8a", "#201a30"], tip: "Dáng tự nhiên như đang đi chơi: kéo vali, cầm bản đồ, tự quay vlog. Nhờ bạn chụp từ xa 3–4 m để thấy cả bối cảnh.", cards: [
    { pose: "walk", n: "Kéo vali ở sân ga", f: "vl1", box: [1, 0, 2, 3], l: ["Kéo vali bước đều, nhìn phía trước", "Đứng giữa khung", "Chừa sảnh hai bên"] },
    { pose: "stand", n: "Cầm điện thoại, ly cà phê ở phố cổ", f: "vl2", box: [1, 0, 2, 3], l: ["Một tay điện thoại, tay kia ly cà phê", "Đứng lệch giữa, nhìn máy", "Chừa tường vàng phía sau"] },
    { pose: "wave", n: "Vẫy tay chào ở địa danh", f: "vl3", box: [1, 0, 2, 3], l: ["Vẫy tay chào, cười tươi", "Đứng trước cổng thành", "Chừa địa danh phía sau"] },
    { pose: "sit", n: "Ngồi cửa sổ tàu", f: "vl4", box: [0, 0, 2, 3], l: ["Tựa tay lên cằm, nhìn ra cửa sổ", "Chụp chếch 45°", "Chừa cảnh đồng ruộng bên phải"] },
    { pose: "walk", n: "Đi dạo đường biển vắng", f: "mh3", box: [1, 0, 3, 3], l: ["Bước đều, cười nhìn máy", "Đứng ở bên phải khung", "Chừa biển và trời bên trái"] },
    { pose: "sit", n: "Ngồi ghế quán ven hồ", f: "mh4", box: [1, 0, 3, 3], l: ["Ngồi ghế cao, cầm ly cà phê", "Cười nhìn máy", "Chừa hồ và núi ở bên trái"] },
    { pose: "wave", n: "Kéo vali vẫy tay ở phố cổ", f: "mh5", box: [1, 0, 3, 3], l: ["Kéo vali, giơ tay vẫy", "Quay đầu cười", "Chừa con hẻm phía trước"] },
    { pose: "sit", n: "Ngồi ghế sân ga xem điện thoại", f: "mh6", box: [1, 0, 3, 3], l: ["Ngồi nghiêng, cúi xem điện thoại", "Ba lô để cạnh", "Chừa đường ray bên trái"] },
    { pose: "walk", n: "Đi trên cầu ven sông", f: "mh7", box: [1, 0, 3, 3], l: ["Đi bước dài, nhìn phía trước", "Váy bay nhẹ", "Chừa skyline bên trái"] } ] },
  { id: "doisong", n: "Đời thường", ic: "🌿", c: ["#6a8a6a", "#1c2a1c"], tip: "Chụp nhẹ nhàng như ảnh đời thường: đi dạo, chợ, hiệu sách. Ánh sáng tự nhiên, đừng gồng dáng, cười thật.", cards: [
    { pose: "walk", n: "Đi dạo công viên", f: "ds1", box: [1, 0, 2, 3], l: ["Đi chậm, tay cầm túi vải", "Mắt nhìn phía trước", "Chừa lối đi phía trước"] },
    { pose: "stand", n: "Hiệu sách, thư viện", f: "ds2", box: [1, 0, 2, 3], l: ["Cầm sách đọc, dựa nhẹ giá", "Cúi đầu nhìn nghiêng", "Ánh đèn ấm, chừa kệ sách"] },
    { pose: "sit", n: "Ngồi bậc thềm nhà cổ", f: "ds3", box: [0, 0, 2, 3], l: ["Ôm gối, nhìn nghiêng ra xa", "Chụp ngang tầm mắt", "Chừa cửa gỗ bên phải"] },
    { pose: "hip", n: "Dắt xe đạp có giỏ hoa", f: "ds4", box: [1, 0, 3, 3], l: ["Dắt xe, quay đầu cười", "Đứng bên phải khung", "Chừa đường phố bên trái"] },
    { pose: "sit", n: "Ngồi sofa cà phê cạnh cửa sổ", f: "mh9", box: [1, 0, 3, 3], l: ["Hai tay cầm ly, nhìn ra cửa sổ", "Ánh sáng cửa sổ từ bên trái", "Chụp ngang tầm mắt"] } ] },
  { id: "an", n: "Ăn uống / quán ăn", ic: "🍜", c: ["#a8603a", "#2a1408"], tip: "Chụp lúc đồ ăn vừa ra, ánh sáng cạnh cửa sổ hoặc đèn vàng. Đặt đồ ăn ở tiền cảnh, mặt ở 1/3 khung.", cards: [
    { pose: "face", n: "Nâng ly nhìn máy", f: "an1", box: [0, 0, 3, 2], l: ["Hai tay nâng ly trước ngực", "Cười nhìn máy", "Bàn đồ ăn ở phía dưới"] },
    { pose: "face", n: "Gắp đồ ăn đưa lên", f: "an2", box: [0, 0, 3, 2], l: ["Dùng đũa gắp đưa gần miệng", "Chụp cận, hơi chếch lên", "Nồi lẩu hoặc nướng làm nền"] },
    { pose: "sit", n: "Ngồi quán vỉa hè", f: "an3", box: [0, 0, 2, 3], l: ["Ngồi ghế nhựa thấp, tô phở trên bàn", "Cười, tay cầm đũa", "Chụp ngang tầm mắt"] },
    { pose: "walk", n: "Cầm ly nước đi chợ đêm", f: "an4", box: [1, 0, 2, 3], l: ["Một tay cầm ly nước mang đi", "Bước chậm, nhìn biển hiệu", "Chừa phố ẩm thực phía trước"] } ] },
  { id: 'pho', n: 'Phố / đường hàng cây', ic: '🌳', c: ['#4a6a4a', '#1d2a1d'], tip: 'Chọn con phố có hàng cây hoặc tường màu trầm. Giờ đẹp: sáng sớm hoặc 16–17h, ánh nắng xiên. Đứng cách nền 2–3 m để nền hơi mờ.', cards: [
    { pose: 'walk', n: 'Bước chậm nhìn xa', box: [0, 0, 2, 3], l: ['Người ở 6 ô bên trái', 'Bước chậm, mắt nhìn ra xa', 'Chừa khoảng trống phía trước người đi'] },
    { pose: 'back', n: 'Quay lưng nhìn phố', box: [0, 1, 2, 3], l: ['Người chiếm 3 ô bên trái', 'Quay lưng, hơi ngẩng nhìn ra xa'] },
    { pose: 'stand', n: 'Quay đầu cười', box: [0, 0, 2, 3], l: ['Quay đầu mỉm cười nhìn ống kính', 'Người ở 6 ô bên trái'] } ] },
  { id: 'ga', n: 'Nhà ga / quán / cửa kính', ic: '🚉', c: ['#5a5a6a', '#1c1c24'], tip: 'Chọn nơi có ánh đèn ấm, hoặc cửa sổ có ánh sáng tự nhiên. Đứng gần nguồn sáng, mặt hướng về phía sáng.', cards: [
    { pose: 'stand', n: 'Quay đầu nhìn máy', box: [0, 0, 2, 3], l: ['Quay đầu cười nhìn ống kính', 'Người ở 6 ô bên trái', 'Giữ khoảng cho ánh đèn bên phải'] },
    { pose: 'sit', n: 'Ngồi nghiêng ghế', box: [1, 0, 3, 3], l: ['Ngồi nghiêng người trên ghế', 'Hai tay đặt lên lưng ghế', 'Người ở 6 ô bên phải'] },
    { pose: 'hip', n: 'Tay cầm điện thoại', box: [0, 0, 2, 3], l: ['Tay cầm điện thoại tự nhiên', 'Mắt nhìn xuống hoặc nhìn nghiêng'] } ] },
  { id: 'hoa', n: 'Hoa / bờ hồ', ic: '🌸', c: ['#c58fa5', '#3d2a3a'], tip: 'Hoa nở và mặt hồ đứng yên đẹp nhất lúc sáng sớm hoặc chiều muộn. Dùng hoa làm tiền cảnh mờ để tăng chiều sâu.', cards: [
    { pose: 'back', n: 'Mỉm cười nhìn xa', box: [0, 1, 2, 3], l: ['Người ở 6 ô bên trái', 'Mỉm cười, mắt nhìn ra xa mặt hồ'] },
    { pose: "stand", n: "Cổng hoa hồng", f: "ho1", box: [1, 0, 2, 3], l: ["Đứng giữa cổng vòm hoa, cầm mũ", "Quay đầu nhìn nghiêng", "Hoa ở tiền cảnh mờ"] },
    { pose: "wide", n: "Cánh đồng hoa vàng", f: "ho2", box: [1, 0, 2, 3], l: ["Dang tay chạm hoa, bước chậm", "Chụp từ thấp", "Chừa núi xa phía trên"] },
    { pose: "sit", n: "Ngồi dưới cây hoa anh đào", f: "ho3", box: [0, 0, 2, 3], l: ["Ngồi cạnh thân cây, ngẩng nhìn hoa", "Tay đặt lên đầu gối", "Chừa cành hoa phía trên"] },
    { pose: "stand", n: "Đứng giữa cánh đồng oải hương", f: "mh10", box: [1, 0, 3, 3], l: ["Một tay chạm hoa, cười nhìn máy", "Đứng bên phải khung", "Chừa luống hoa dẫn tới đồi xa"] },
    { pose: 'wave', n: 'Giơ tay vui vẻ', box: [1, 0, 3, 3], l: ['Hai bó hoa hoặc cành hoa làm tiền cảnh', 'Chừa trống 3 ô phía trên'] },
    { pose: 'face', n: 'Cận mặt cạnh hoa', box: [1, 0, 3, 2], l: ['Cận mặt, hoa che một góc khung', 'Chừa trống phía trên và bên phải'] } ] },
  { id: 'dong', n: 'Đồng cỏ / đồi / rừng', ic: '⛰️', c: ['#7c8a3a', '#2a2a14'], tip: 'Đi lúc nắng chiều vàng cho tóc có viền sáng. Mặc áo sáng màu để nổi trên nền xanh hoặc nâu.', cards: [
    { pose: 'wide', n: 'Dang tay đón gió', box: [0, 1, 2, 3], l: ['Dang tay duỗi thẳng, đầy sức sống', 'Chừa trống 3 ô phía trên và 2 ô bên phải'] },
    { pose: "sit", n: "Ngồi bên hồ mùa thu", f: "dg1", box: [0, 0, 2, 3], l: ["Ngồi bên hồ lá đỏ, một chân co", "Nhìn mặt nước", "Chừa hồ bên phải"] },
    { pose: 'sit', n: 'Ngồi hoặc nằm trên cỏ', box: [1, 0, 3, 3], l: ['Người ở 6 ô bên phải', 'Chụp toàn thân, chừa cảnh bên trái'] },
    { pose: 'back', n: 'Quay lưng ngắm cảnh', box: [1, 1, 3, 3], l: ['Ngẩng nhìn ra xa, vai thả lỏng', 'Chừa phong cảnh ở 1/3 khung bên trái'] } ] },
  { id: 'nha', n: 'Nhà cổ / quán Nhật', ic: '🏯', c: ['#7a5a3a', '#241810'], tip: 'Hợp tường gỗ, cửa trượt, đèn lồng. Chọn tông nâu, kem, mặc áo trơn để hợp nền.', cards: [
    { pose: 'sit', n: 'Ngồi nghiêng ghế', box: [1, 0, 3, 3], l: ['Ngồi nghiêng người trên ghế', 'Hai tay đặt lên lưng ghế'] },
    { pose: 'stand', n: 'Đứng cạnh cửa', box: [1, 0, 2, 3], l: ['Đứng cạnh khung cửa, dựa nhẹ', 'Mắt nhìn ra ngoài, miệng cười nhẹ'] } ] },
  { id: 'bien', n: 'Biển / tuyết', ic: '🏖️', c: ['#6a8aa8', '#1a2430'], tip: 'Nền sáng nên tăng sáng 0.3–0.7 EV hoặc bấm vào mặt người để lấy nét và đo sáng. Mặc màu đậm để nổi trên cát, tuyết.', cards: [
    { pose: 'jump', n: 'Giơ chân cao dang tay', box: [0, 0, 2, 3], l: ['Dang tay, nhấc một chân cao', 'Chụp liên tiếp, chụp từ thấp hướng lên'] },
    { pose: "walk", n: "Đi dạo trên bờ cát", f: "bi1", box: [1, 0, 2, 3], l: ["Đi chân trần, váy bay nhẹ", "Nhìn ra biển", "Chừa sóng và trời"] },
    { pose: "sit", n: "Ngồi ghế dưới ô bãi biển", f: "bi2", box: [1, 0, 3, 3], l: ["Ngồi dựa, mũ rộng vành, kính râm", "Nhìn biển", "Chừa biển bên trái"] },
    { pose: "back", n: "Quay lưng đứng bên vách đá", f: "bi3", box: [0, 0, 2, 3], l: ["Quay lưng nhìn biển", "Một tay giữ mũ", "Chừa biển và trời"] },
    { pose: "stand", n: "Đội mũ cói trên bãi biển", f: "mh8", box: [1, 0, 3, 3], l: ["Một tay giữ vành mũ, quay cười", "Đứng bên phải khung", "Chừa biển và trời bên trái"] },
    { pose: "stand", n: "Đứng bên hồ tuyết cầm đồ uống", f: "mh11", box: [1, 0, 3, 3], l: ["Cầm cốc nóng, nhìn ra hồ", "Đứng giữa-phải khung", "Chừa núi tuyết bên trái"] },
    { pose: 'wide', n: 'Dang tay đón gió', box: [0, 1, 2, 3], l: ['Chừa nhiều trời phía trên', 'Chụp từ thấp hướng lên'] } ] },
  { id: 'sn', n: 'Sinh nhật / bánh', ic: '🎂', c: ['#a8527a', '#2a1020'], tip: 'Chụp gần, ánh sáng ấm, tắt đèn trần để nến nổi bật. Dùng mũ giấy, bánh làm tiền cảnh.', cards: [
    { pose: 'face', n: 'Chống cằm cười', box: [0, 1, 3, 3], l: ['Chừa trống phía trên', 'Mỉm cười nhìn ống kính', 'Tay chống cằm, cạnh bánh kem'] },
    { pose: 'face', n: 'Thổi nến', f: 'sn1', box: [0, 1, 3, 3], l: ['Máy ngang mặt, chụp gần', 'Nhắm mắt ước, chúm môi thổi nến', 'Tắt đèn trần để ánh nến nổi bật'] },
    { pose: 'stand', n: 'Bưng bánh', f: 'sn2', box: [1, 0, 3, 3], l: ['Hai tay bưng bánh đưa về phía máy', 'Cười tươi nhìn ống kính', 'Bóng bay, đèn dây làm nền phía sau'] },
    { pose: 'sit', n: 'Ngồi vỗ tay', f: 'sn3', box: [0, 1, 3, 3], l: ['Chụp nghiêng, ngồi cạnh bàn bánh', 'Vỗ tay, cười thật', 'Chụp liên tiếp để bắt khoảnh khắc'] },
    { pose: 'wave', n: 'Tung confetti', f: 'sn4', box: [0, 0, 2, 3], l: ['Hai tay giơ cao tung hoa giấy', 'Chụp liên tiếp hoặc hẹn giờ', 'Chừa trống phía trên cho confetti'] } ] },
  { id: 'cf', n: 'Cà phê / phố cổ', ic: '☕', c: ['#8a6a4a', '#2a1c10'], tip: 'Chọn góc phố có biển hiệu và cửa gỗ, đứng lệch về một bên và chừa bối cảnh.', cards: [
    { pose: 'stand', n: 'Cầm cốc cà phê', box: [1, 0, 3, 3], l: ['Hơi nghiêng người, tay trái giơ cốc cà phê', 'Mỉm cười nhìn ống kính', 'Đặt máy ở phía trước bên trái'] },
    { pose: 'sit', n: 'Ngồi bên cửa sổ', f: 'cf1', box: [0, 1, 2, 3], l: ['Chụp chếch 45°, ánh sáng cửa sổ', 'Hai tay ôm cốc, nhìn ra ngoài', 'Để dĩa bánh trên bàn làm điểm nhấn'] },
    { pose: 'walk', n: 'Đi dạo cầm cốc', f: 'cf2', box: [0, 0, 2, 3], l: ['Bước chậm, nhìn phía trước', 'Cầm cốc cà phê mang đi', 'Chừa đường phố phía trước người đi'] },
    { pose: 'back', n: 'Quay lưng ngắm phố', f: 'cf3', box: [1, 0, 3, 3], l: ['Quay lưng, ngẩng nhìn biển hiệu', 'Tay cầm cốc buông tự nhiên', 'Đứng lệch phải, chừa phố cổ bên trái'] },
    { pose: 'hip', n: 'Tựa tường cười', f: 'cf4', box: [1, 0, 3, 3], l: ['Tựa vai vào tường gỗ', 'Tay kia đút túi áo, cười nhìn lệch', 'Chụp từ ngang hông, hơi chếch lên'] } ] },
];
/* Ảnh mẫu thật (nhân vật Mai) theo thứ tự thẻ; thẻ nào thiếu ảnh thì dùng hình bóng người */
const POSE_PHOTOS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
const NEW_PHOTOS = ['sn1', 'sn2', 'sn3', 'sn4', 'cf1', 'cf2', 'cf3', 'cf4', 'ph1', 'ph2', 'ph3', 'ph4', 'ph5', 'ph6', 'mh0', 'mh1', 'mh2', 'vl1', 'vl2', 'vl3', 'vl4', 'mh3', 'mh4', 'mh5', 'mh6', 'mh7', 'ds1', 'ds2', 'ds3', 'ds4', 'mh9', 'an1', 'an2', 'an3', 'an4', 'ho1', 'ho2', 'ho3', 'dg1', 'bi1', 'bi2', 'bi3', 'mh10', 'mh8', 'mh11']; /* tên ảnh (thuộc tính f) đã có file trong poses/ */
{ let n = 0; SCENES.forEach((s) => s.cards.forEach((c) => { if (c.f) { if (NEW_PHOTOS.includes(c.f)) c.img = 'poses/' + c.f + '.jpg'; return; } if (POSE_PHOTOS.includes(n)) c.img = 'poses/p' + n + '.jpg'; n++; })); }
/* tự nhận ảnh mới: thẻ có f mà chưa có img thì thử tải poses/<f>.jpg */
SCENES.forEach((s) => s.cards.forEach((c) => { if (c.f && !c.img) { const im = new Image(); im.onload = () => { c.img = 'poses/' + c.f + '.jpg'; }; im.src = 'poses/' + c.f + '.jpg'; } }));
let guide = { sc: 'basic', i: 0 }, userImg = null;
const curCard = () => { const sc = SCENES.find((x) => x.id === guide.sc) || SCENES[0]; return sc.cards[guide.i] || sc.cards[0]; };
function thirdsCard(c, scn) {
  const [a, b, d, e] = c.box, x0 = a * 100, y0 = b * 133.3, w = (d - a) * 100, h = (e - b) * 133.3;
  const sy = Math.min(1, h / 150), sx = Math.min(1, w / 80), k = Math.max(0.55, Math.min(sx, sy)), tx = x0 + w / 2 - 50 * k, ty = y0 + h - 160 * k;
  return '<svg viewBox="0 0 300 400" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g' + scn.id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + scn.c[0] + '"/><stop offset="1" stop-color="' + scn.c[1] + '"/></linearGradient></defs>' +
    '<rect width="300" height="400" fill="url(#g' + scn.id + ')"/>' + (c.img ? '<image href="' + c.img + '" width="300" height="400" preserveAspectRatio="xMidYMid slice"/>' : '') + '<rect x="' + x0 + '" y="' + y0 + '" width="' + w + '" height="' + h + '" fill="#ffe08a" fill-opacity=".16" stroke="#ffe08a" stroke-width="2" stroke-dasharray="8 6"/>' +
    '<g stroke="#fff" stroke-opacity=".55" stroke-width="1.2"><line x1="100" y1="0" x2="100" y2="400"/><line x1="200" y1="0" x2="200" y2="400"/><line x1="0" y1="133" x2="300" y2="133"/><line x1="0" y1="267" x2="300" y2="267"/></g>' +
    (c.img ? '' : '<g transform="translate(' + tx + ',' + ty + ') scale(' + k + ')" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" color="#fff" opacity=".92">' + poseSvg(c.pose) + '</g>') + '</svg>';
}

/* ---------- 2. Bộ phong cách (preset) ---------- */
const NEUTRAL = { exp: 0, con: 1, sat: 1, temp: 0, tint: 0, sh: 0, hi: 0, fade: 0, vig: 0, grain: 0, sharp: 0, bw: false, st: [0, 0, 0], ht: [0, 0, 0], lut: null };
const PRESETS = [
  { id: 'nat', n: 'Tự nhiên', p: { con: 1.04, sat: 1.05, sharp: 0.25 } },
  { id: 'bright', n: 'Tươi sáng', p: { exp: 0.12, con: 1.06, sat: 1.18, temp: 0.05, sh: 0.15, sharp: 0.3 } },
  { id: 'cine', n: 'Điện ảnh', p: { con: 1.15, sat: 0.95, vig: 0.25, st: [-0.03, 0.01, 0.05], ht: [0.05, 0.02, -0.04], sharp: 0.2 } },
  { id: 'sunset', n: 'Hoàng hôn ấm', p: { temp: 0.3, sat: 1.12, con: 1.08, hi: -0.1, vig: 0.15, ht: [0.05, 0.015, -0.03] } },
  { id: 'vintage', n: 'Phim cổ điển', p: { fade: 0.12, sat: 0.8, temp: 0.12, grain: 0.06, vig: 0.3, con: 0.95 } },
  { id: 'pastel', n: 'Pastel mơ', p: { exp: 0.15, con: 0.88, sat: 0.85, fade: 0.1, temp: 0.04, sh: 0.25 } },
  { id: 'moody', n: 'Trầm tối', p: { exp: -0.15, con: 1.2, sat: 0.85, sh: -0.1, vig: 0.4, st: [-0.03, 0.01, 0.04] } },
  { id: 'bw', n: 'Đen trắng', p: { bw: true, con: 1.25, grain: 0.05, vig: 0.25, sharp: 0.3 } },
  { id: 'portra', n: 'Chân dung Portra', p: { lut: 'luts/l1.cube', sharp: 0.2 } },
  { id: 'portra4', n: 'Da ấm Portra 400', p: { lut: 'luts/l3.cube', sharp: 0.2 } },
  { id: 'astia', n: 'Hoa lá Astia', p: { lut: 'luts/l2.cube' } },
  { id: 'pro400', n: 'Pastel Pro 400H', p: { lut: 'luts/l4.cube' } },
  { id: 'velvia', n: 'Phong cảnh Velvia', p: { lut: 'luts/l7.cube', sharp: 0.3 } },
  { id: 'ektar', n: 'Rực rỡ Ektar', p: { lut: 'luts/l9.cube' } },
];

/* ---------- 3. Xử lý ảnh (thuần, không phụ thuộc giao diện) ---------- */
function parseCube(txt) {
  let N = 0; const vals = [];
  for (const raw of txt.split(/\r?\n/)) {
    const l = raw.trim(); if (!l || l[0] === '#') continue;
    if (/^LUT_3D_SIZE/i.test(l)) N = parseInt(l.split(/\s+/)[1], 10);
    else if (/^[-+0-9.]/.test(l)) { const q = l.split(/\s+/); vals.push(+q[0], +q[1], +q[2]); }
  }
  if (!N || vals.length < N * N * N * 3) return null;
  return { N, v: Float32Array.from(vals) };
}
/* phân tích ảnh: kéo dải sáng, cân gamma, cân trắng nhẹ → bảng tra 256 giá trị cho mỗi kênh */
function analyze(imgData) {
  const d = imgData.data, hist = new Uint32Array(256); let sr = 0, sg = 0, sb = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) { const l = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) | 0; hist[l]++; sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; n++; }
  const pct = (q) => { let a = 0; const t = n * q; for (let i = 0; i < 256; i++) { a += hist[i]; if (a >= t) return i / 255; } return 1; };
  let lo = pct(0.004), hi = pct(0.996); if (hi - lo < 0.35) { lo = Math.min(lo, 0.1); hi = Math.max(hi, 0.9); }
  lo = Math.min(lo, 0.12); hi = Math.max(hi, 0.88);
  const avg = [sr / n / 255, sg / n / 255, sb / n / 255], ml = (avg[0] + avg[1] + avg[2]) / 3;
  const gain = avg.map((c) => clamp(1 + (ml / Math.max(c, 0.02) - 1) * 0.5, 0.93, 1.07));
  const meanL = clamp((0.2126 * avg[0] + 0.7152 * avg[1] + 0.0722 * avg[2] - lo) / Math.max(0.2, hi - lo), 0.05, 0.95);
  const gamma = clamp(Math.log(0.46) / Math.log(meanL), 0.72, 1.35);
  const T = [new Float32Array(256), new Float32Array(256), new Float32Array(256)];
  for (let c = 0; c < 3; c++) for (let v = 0; v < 256; v++) {
    let x = clamp((v / 255 * gain[c] - lo) / (hi - lo), 0, 1); const m = Math.pow(x, gamma);
    T[c][v] = v / 255 + (m - v / 255) * 0.85;
  }
  return { T, lo, hi, gamma, gain };
}
function sampleLut(L, r, g, b, out) {
  const N = L.N, s = N - 1, v = L.v;
  const fr = clamp(r, 0, 1) * s, fg = clamp(g, 0, 1) * s, fb = clamp(b, 0, 1) * s;
  const r0 = Math.min(fr | 0, N - 2), g0 = Math.min(fg | 0, N - 2), b0 = Math.min(fb | 0, N - 2), dr = fr - r0, dg = fg - g0, db = fb - b0;
  for (let c = 0; c < 3; c++) {
    const at = (rr, gg, bb) => v[(((bb * N + gg) * N) + rr) * 3 + c];
    const c00 = at(r0, g0, b0) * (1 - dr) + at(r0 + 1, g0, b0) * dr, c10 = at(r0, g0 + 1, b0) * (1 - dr) + at(r0 + 1, g0 + 1, b0) * dr;
    const c01 = at(r0, g0, b0 + 1) * (1 - dr) + at(r0 + 1, g0, b0 + 1) * dr, c11 = at(r0, g0 + 1, b0 + 1) * (1 - dr) + at(r0 + 1, g0 + 1, b0 + 1) * dr;
    out[c] = (c00 * (1 - dg) + c10 * dg) * (1 - db) + (c01 * (1 - dg) + c11 * dg) * db;
  }
}
function renderImage(img, P, A, L) {
  const d = img.data, W = img.width, H = img.height, N = W * H;
  const ex = Math.pow(2, P.exp), gr = 1 + P.temp * 0.15, gb = 1 - P.temp * 0.15, gg = 1 - P.tint * 0.08;
  const useA = !!A, T0 = A && A.T[0], T1 = A && A.T[1], T2 = A && A.T[2];
  const out = [0, 0, 0], cx = W / 2, cy = H / 2, lutAmt = L ? (P.lutAmt == null ? 1 : P.lutAmt) : 0;
  const tone = P.st.some((x) => x) || P.ht.some((x) => x);
  for (let p = 0, i = 0; p < N; p++, i += 4) {
    let r, g, b;
    if (useA) { r = T0[d[i]]; g = T1[d[i + 1]]; b = T2[d[i + 2]]; } else { r = d[i] / 255; g = d[i + 1] / 255; b = d[i + 2] / 255; }
    r *= ex * gr; g *= ex * gg; b *= ex * gb;
    let l = 0.2126 * r + 0.7152 * g + 0.0722 * b; l = l < 0 ? 0 : l > 1 ? 1 : l;
    if (P.sh || P.hi) { const dl = P.sh * (1 - l) * (1 - l) * 0.3 + P.hi * l * l * 0.3; r += dl; g += dl; b += dl; }
    if (P.con !== 1) { r = (r - 0.5) * P.con + 0.5; g = (g - 0.5) * P.con + 0.5; b = (b - 0.5) * P.con + 0.5; }
    if (P.fade) { const k = 1 - P.fade; r = r * k + P.fade * 0.14; g = g * k + P.fade * 0.14; b = b * k + P.fade * 0.14; }
    const l2 = 0.2126 * r + 0.7152 * g + 0.0722 * b, sat = P.bw ? 0 : P.sat;
    if (sat !== 1) { r = l2 + (r - l2) * sat; g = l2 + (g - l2) * sat; b = l2 + (b - l2) * sat; }
    if (tone) { const lc = l2 < 0 ? 0 : l2 > 1 ? 1 : l2, ws = (1 - lc) * (1 - lc), wh = lc * lc; r += ws * P.st[0] + wh * P.ht[0]; g += ws * P.st[1] + wh * P.ht[1]; b += ws * P.st[2] + wh * P.ht[2]; }
    r = r < 0 ? 0 : r > 1 ? 1 : r; g = g < 0 ? 0 : g > 1 ? 1 : g; b = b < 0 ? 0 : b > 1 ? 1 : b;
    if (lutAmt > 0) { sampleLut(L, r, g, b, out); r += (out[0] - r) * lutAmt; g += (out[1] - g) * lutAmt; b += (out[2] - b) * lutAmt; }
    if (P.vig) { const x = (p % W - cx) / cx, y = ((p / W | 0) - cy) / cy, d2 = (x * x + y * y) / 2, f = 1 - P.vig * d2 * Math.sqrt(d2); r *= f; g *= f; b *= f; }
    if (P.grain) { const nz = (Math.random() - 0.5) * P.grain; r += nz; g += nz; b += nz; }
    d[i] = r < 0 ? 0 : r > 1 ? 255 : r * 255 + 0.5; d[i + 1] = g < 0 ? 0 : g > 1 ? 255 : g * 255 + 0.5; d[i + 2] = b < 0 ? 0 : b > 1 ? 255 : b * 255 + 0.5;
  }
  if (P.sharp > 0.01) sharpen(img, P.sharp);
}
function sharpen(img, amt) {
  const d = img.data, W = img.width, H = img.height, src = new Uint8ClampedArray(d), k = amt * 0.9;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = (y * W + x) * 4;
    for (let c = 0; c < 3; c++) {
      const j = i + c, blur = (src[j - 4] + src[j + 4] + src[j - W * 4] + src[j + W * 4] + src[j] * 4) / 8;
      d[j] = clamp(src[j] + (src[j] - blur) * k, 0, 255);
    }
  }
}
/* tham số cuối = preset (pha theo độ mạnh) + chỉnh tay */
function finalParams(ph) {
  const preset = PRESETS.find((x) => x.id === ph.preset) || PRESETS[0], base = { ...NEUTRAL, ...preset.p }, s = ph.strength, a = ph.adj;
  const mix = (n, t) => n + (t - n) * s, mixv = (v) => v.map((x) => x * s);
  return {
    exp: mix(0, base.exp) + a.exp * 1.2, con: mix(1, base.con) * (1 + a.con * 0.5), sat: mix(1, base.sat) * (1 + a.sat), temp: mix(0, base.temp) + a.temp, tint: 0,
    sh: mix(0, base.sh) + a.sh, hi: mix(0, base.hi) + a.hi, fade: mix(0, base.fade), vig: Math.max(0, mix(0, base.vig) + a.vig), grain: mix(0, base.grain),
    sharp: clamp(mix(0, base.sharp) + a.sharp, 0, 1.2), bw: base.bw && s > 0.5, st: mixv(base.st), ht: mixv(base.ht), lut: base.lut, lutAmt: s,
  };
}
const ADJ0 = () => ({ exp: 0, con: 0, sat: 0, temp: 0, sh: 0, hi: 0, vig: 0, sharp: 0 });

/* ---------- 4. Trạng thái ---------- */
const photos = []; let cur = -1, nextId = 1; const lutCache = new Map();
async function getLut(path) {
  if (!path) return null; if (lutCache.has(path)) return lutCache.get(path);
  let L = null; try { L = parseCube(await (await fetch(new URL(path, import.meta.url))).text()); } catch (_) { }
  lutCache.set(path, L); return L;
}
async function decode(file, maxSide, maxPix) {
  let bmp, w, h;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); w = bmp.width; h = bmp.height; }
  catch (_) {
    bmp = await new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { ok(im); }; im.onerror = no; im.src = u; }); w = bmp.naturalWidth; h = bmp.naturalHeight;
  }
  let s = Math.min(1, maxSide / Math.max(w, h), Math.sqrt(maxPix / (w * h)));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); if (bmp.close) bmp.close();
  return c;
}
async function addPhoto(file, name) {
  const prev = await decode(file, 1400, 2.2e6);
  const th = document.createElement('canvas'); const k = 120 / Math.max(prev.width, prev.height); th.width = Math.round(prev.width * k); th.height = Math.round(prev.height * k); th.getContext('2d').drawImage(prev, 0, 0, th.width, th.height);
  const ph = { id: nextId++, file, name: name || file.name || ('anh-' + Date.now() + '.jpg'), prev, thumb: th.toDataURL('image/jpeg', 0.7), preset: 'nat', strength: 1, auto: true, adj: ADJ0(), an: analyze(prev.getContext('2d').getImageData(0, 0, prev.width, prev.height)) };
  photos.push(ph); cur = photos.length - 1; return ph;
}

/* ---------- 5. Giao diện ---------- */
const css = `
#photo{position:fixed;inset:0;z-index:60;background:var(--bg);display:flex;flex-direction:column;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}
#photo[hidden]{display:none}
.ph-top{display:flex;gap:6px;align-items:center;padding:8px 10px}
.ph-tabs{display:flex;gap:6px;flex:1}.ph-tabs button{flex:1;padding:10px 4px}
#phBody{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:0 10px 24px}
.ph-stage{position:relative;width:100%;max-width:440px;margin:0 auto;background:#000;border-radius:12px;overflow:hidden;aspect-ratio:3/4}
.ph-stage video{width:100%;height:100%;object-fit:cover;display:block}
.ph-stage .ov{position:absolute;inset:0;pointer-events:none}
.ph-ghost{position:absolute;left:50%;bottom:3%;transform:translateX(-50%);color:#fff;opacity:.5;pointer-events:none}
.ph-ghost svg{width:100%;height:100%}
.ph-cd{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:96px;font-weight:800;color:#fff;text-shadow:0 2px 12px #000}
.ph-flash{position:absolute;inset:0;background:#fff;opacity:0;transition:opacity .25s;pointer-events:none}
.ph-row{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0;align-items:center}
.ph-scroll{display:flex;gap:8px;overflow-x:auto;padding:4px 0 8px;-webkit-overflow-scrolling:touch}
.ph-card{flex:0 0 84px;text-align:center;font-size:12px;border:2px solid var(--line);border-radius:10px;padding:6px 4px;background:var(--p1)}
.ph-card.on{border-color:var(--ac)}.ph-card svg{height:78px;width:auto;color:#cbd5e1}
.ph-shutter{width:72px;height:72px;border-radius:50%;border:5px solid #fff;background:var(--ac);margin:6px auto;display:block;padding:0}
.ph-th{flex:0 0 64px;height:64px;border-radius:8px;background-size:cover;background-position:center;border:2px solid transparent;position:relative}
.ph-th.on{border-color:var(--ac)}
.ph-th b{position:absolute;top:-6px;right:-6px;background:#000a;border-radius:50%;width:20px;height:20px;line-height:20px;text-align:center;font-size:12px}
.ph-prev{display:block;max-width:100%;max-height:46vh;margin:0 auto;border-radius:10px;background:#000}
.ph-pre{flex:0 0 auto;white-space:nowrap;padding:8px 12px}
.ph-sl{display:grid;grid-template-columns:92px 1fr 40px;gap:6px;align-items:center;margin:4px 0;font-size:13px}
.ph-sl input{width:100%}
.ph-tabs button.on,#photo .chip.on{background:var(--ac2);border-color:var(--ac2);color:#fff}
.ph-cap{position:absolute;left:8px;right:8px;top:8px;pointer-events:none;color:#ffe08a;font-size:13px;font-weight:700;text-shadow:0 1px 4px #000,0 0 8px #000;line-height:1.35}
.ph-sc{flex:0 0 auto;white-space:nowrap;padding:8px 12px}
.ph-gc{flex:0 0 96px;border:2px solid var(--line);border-radius:10px;overflow:hidden;background:var(--p1);text-align:center;font-size:11px}
.ph-gc.on{border-color:var(--ac)}.ph-gc svg,.ph-gc img{display:block;width:100%;aspect-ratio:3/4;object-fit:cover}.ph-gc div{padding:3px 2px}
.ph-guide{background:var(--p1);border:1px solid var(--line);border-radius:10px;padding:10px;margin:8px 0;font-size:14px;line-height:1.5}
.ph-guide b{color:#ffe08a}.ph-guide ul{margin:4px 0 0;padding-left:18px}
.ph-hint{color:var(--mu);font-size:13px;margin:6px 0}
.ph-msg{color:#ffd36b;font-size:13px;margin:6px 0}
`;
const style = document.createElement('style'); style.textContent = css; document.head.append(style);

const root = el('div'); root.id = 'photo'; root.hidden = true;
const top = el('div', 'ph-top'); const bX = el('button', 'ic', '✕'); const tabs = el('div', 'ph-tabs');
const tCam = el('button', 'on', '📷 Chụp'), tEdit = el('button', '', '🎨 Chỉnh ảnh'); tabs.append(tCam, tEdit); top.append(bX, tabs);
const body = el('div'); body.id = 'phBody'; root.append(top, body); document.body.append(root);
const pCam = el('div'), pEdit = el('div'); body.append(pCam, pEdit);
const inCap = el('input'); inCap.type = 'file'; inCap.accept = 'image/*'; inCap.setAttribute('capture', 'environment'); inCap.hidden = true;
const inCap2 = el('input'); inCap2.type = 'file'; inCap2.accept = 'image/*'; inCap2.hidden = true;
const inPick = el('input'); inPick.type = 'file'; inPick.accept = 'image/*'; inPick.multiple = true; inPick.hidden = true;
root.append(inCap, inCap2, inPick);
let tab = 'cam';
function setTab(t) { tab = t; tCam.classList.toggle('on', t === 'cam'); tEdit.classList.toggle('on', t === 'edit'); pCam.hidden = t !== 'cam'; pEdit.hidden = t !== 'edit'; if (t === 'cam') camStart(); else { camStop(); renderEdit(); } }
tCam.onclick = () => setTab('cam'); tEdit.onclick = () => setTab('edit');
bX.onclick = () => { camStop(); root.hidden = true; };
$('#bPhoto').onclick = () => { root.hidden = false; setTab(photos.length && tab === 'edit' ? 'edit' : 'cam'); };
inCap2.onchange = (e) => inCap.onchange(e);
inCap.onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) { await addPhoto(f); camMsg('Đã nhận ảnh. Mở tab "Chỉnh ảnh" để chỉnh.'); renderCamThumbs(); } };
inPick.onchange = async (e) => { const fs = [...e.target.files]; e.target.value = ''; for (const f of fs) { try { await addPhoto(f); } catch (_) { } } renderCamThumbs(); if (fs.length) setTab('edit'); };

/* ----- tab Chụp ----- */
let lensBar = null, noLive = false, stream = null, facing = 'environment', grid = true, center = false, timer = 0, pose = 'stand', ghostOn = true, ghostScale = 70;
const stage = el('div', 'ph-stage'); let vid = null;
function newVid() { const v = el('video'); v.playsInline = true; v.muted = true; v.setAttribute('playsinline', ''); if (vid) { v.style.display = vid.style.display; vid.srcObject = null; vid.replaceWith(v); } else stage.prepend(v); vid = v; }
newVid();
const ov = el('div', 'ov'); const flash = el('div', 'ph-flash'); const cd = el('div', 'ph-cd'); cd.hidden = true; const ghost = el('div', 'ph-ghost');
const capEl = el('div', 'ph-cap'); stage.append(ov, ghost, capEl, flash, cd);
const camMsgEl = el('div', 'ph-msg'), poseTip = el('div', 'ph-hint');
function drawOv() {
  ov.innerHTML = '<svg viewBox="0 0 300 400" preserveAspectRatio="none" width="100%" height="100%" stroke="#fff" stroke-opacity=".5" stroke-width="1" fill="none">' +
    (grid ? '<line x1="100" y1="0" x2="100" y2="400"/><line x1="200" y1="0" x2="200" y2="400"/><line x1="0" y1="133" x2="300" y2="133"/><line x1="0" y1="267" x2="300" y2="267"/>' : '') +
    (center ? '<line x1="150" y1="0" x2="150" y2="400" stroke="#22d3ee"/><line x1="0" y1="200" x2="300" y2="200" stroke-dasharray="6 6" stroke="#22d3ee"/>' : '') + '</svg>';
  const c = curCard(), bx = c.box;
  ghost.style.display = ghostOn ? 'block' : 'none';
  const refImg = userImg || c.img;
  if (refImg) { ghost.style.cssText += ';left:0;right:0;top:0;bottom:0;height:100%;width:100%;transform:none;opacity:' + (noLive && !userImg ? '1' : '.42'); ghost.style.aspectRatio = 'auto'; ghost.innerHTML = '<img src="' + refImg + '" style="width:100%;height:100%;object-fit:cover">'; }
  else {
    const cw = (bx[2] - bx[0]) / 3, rh = (bx[3] - bx[1]) / 3;
    ghost.style.right = 'auto'; ghost.style.top = 'auto'; ghost.style.width = 'auto'; ghost.style.opacity = noLive ? '.9' : '.5';
    ghost.style.left = ((bx[0] + bx[2]) / 6 * 100) + '%'; ghost.style.transform = 'translateX(-50%)'; ghost.style.bottom = '3%';
    ghost.style.height = Math.round(Math.max(40, Math.min(95, rh * 100 * (ghostScale / 70)))) + '%'; ghost.style.aspectRatio = c.pose === 'couple' || c.pose === 'group3' ? '140/160' : '100/160';
    ghost.innerHTML = poseBox(c.pose); void cw;
  }
  capEl.innerHTML = ghostOn && !userImg ? c.l.map((t) => '• ' + t).join('<br>') : '';
  poseTip.textContent = '';
  renderGuide();
}
const camMsg = (m) => { camMsgEl.textContent = m; };
function panelMode(on) {
  noLive = on; vid.style.display = on ? 'none' : 'block';
  stage.style.background = on ? 'linear-gradient(#232838,#0e0f13)' : '#000'; ghost.style.opacity = on ? '.9' : '.5';
  if (on) { stage.style.aspectRatio = '3/4'; camMsg('Khung Artifacts không cho camera trực tiếp. Chọn dáng mẫu, rồi bấm nút tròn để mở camera iPhone chụp (ảnh tự vào tab Chỉnh ảnh).'); }
}
let dbg = '', lens = 1, zoomD = 1, lensDev = null, curDev = '';
async function findLenses() {
  try { const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); const L = (d) => (d.label || '').toLowerCase();
    const back = all.filter((d) => /back|rear|sau|environment/.test(L(d)));
    lensDev = { names: all.map((d) => d.label || '?').join(' / '), ultra: back.find((d) => /ultra|0[.,]5|siêu/.test(L(d))), tele: back.find((d) => /tele/.test(L(d))), main: back.find((d) => !/ultra|tele|dual|triple/.test(L(d))) || back[0] }; } catch (_) { lensDev = {}; }
}
function applyZoomCss() { vid.style.transform = (facing === 'user' ? 'scaleX(-1) ' : '') + (zoomD > 1 ? 'scale(' + zoomD + ')' : 'none'); if (vid.style.transform === '') vid.style.transform = 'none'; }
async function camStart() {
  camStop(); if (!noLive) camMsg('');
  if (noLive) { panelMode(true); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { panelMode(true); return; }
  newVid();
  const open = async (dev) => navigator.mediaDevices.getUserMedia({ video: dev ? { deviceId: { exact: dev }, width: { ideal: 3024 }, height: { ideal: 4032 } } : { facingMode: { ideal: facing }, width: { ideal: 4096 }, height: { ideal: 3072 } }, audio: false });
  try {
    stream = await open(null);
    if (facing === 'environment') {
      if (!lensDev) await findLenses();
      const want = lens === 0.5 ? lensDev.ultra : lens === 5 ? lensDev.tele : null; /* 1x và 2x dùng luôn luồng camera mặc định để khỏi bị lệch khung */
      const cur = stream.getVideoTracks()[0].getSettings().deviceId;
      dbg = '';
      if (lens === 0.5 || lens === 5) {
        if (want && want.deviceId && want.deviceId !== cur) { try { const s2 = await open(want.deviceId); stream.getTracks().forEach((t) => t.stop()); stream = s2; } catch (e) { dbg = ' · lỗi mở ống kính: ' + (e.name || e); } }
        else if (!want) {
          const tr = stream.getVideoTracks()[0]; const cap = tr.getCapabilities ? tr.getCapabilities() : {};
          if (cap.zoom && cap.zoom.min <= (lens === 0.5 ? 0.5 : 1)) { try { await tr.applyConstraints({ advanced: [{ zoom: Math.max(cap.zoom.min, lens) }] }); dbg = ' · zoom phần cứng ' + lens + 'x'; } catch (_) { } }
          else dbg = ' · không thấy ống kính ' + (lens === 0.5 ? 'siêu rộng' : 'tele') + ' (' + (lensDev.names || 'không có tên') + ')';
        }
      }
      const usedTele = lens === 5 && lensDev.tele && stream.getVideoTracks()[0].getSettings().deviceId === lensDev.tele.deviceId;
      zoomD = lens === 2 ? 2 : lens === 5 ? ((usedTele || /phần cứng/.test(dbg)) ? 1 : 5) : 1;
    } else zoomD = 1;
    vid.srcObject = stream; applyZoomCss(); await vid.play().catch(() => { });
    vid.onloadedmetadata = () => { if (vid.videoWidth) stage.style.aspectRatio = vid.videoWidth + '/' + vid.videoHeight; };
    if (vid.videoWidth) stage.style.aspectRatio = vid.videoWidth + '/' + vid.videoHeight;
    const st = stream.getVideoTracks()[0].getSettings(); camMsg('Độ phân giải: ' + (st.width || '?') + '×' + (st.height || '?') + (zoomD > 1 ? ' · zoom số ' + zoomD + 'x' : '') + dbg);
  } catch (e) { panelMode(true); }
  if (lensBar) [...lensBar.children].forEach((b) => b.classList.toggle('on', +b.dataset.v === lens));
}
function camStop() { if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } vid.srcObject = null; }
async function shoot() {
  if (!stream || !vid.videoWidth) { inCap.click(); return; }
  if (timer) { cd.hidden = false; for (let s = timer; s > 0; s--) { cd.textContent = s; await new Promise((r) => setTimeout(r, 1000)); } cd.hidden = true; }
  const c = document.createElement('canvas'); const vw = vid.videoWidth, vh = vid.videoHeight, cw = Math.round(vw / zoomD), ch = Math.round(vh / zoomD); c.width = cw; c.height = ch; const g2 = c.getContext('2d'); if (facing === 'user') { g2.translate(cw, 0); g2.scale(-1, 1); } g2.drawImage(vid, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 0, 0, cw, ch);
  flash.style.opacity = '.9'; setTimeout(() => (flash.style.opacity = '0'), 120);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.95));
  await addPhoto(new File([blob], 'anh-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '') + '.jpg', { type: 'image/jpeg' }));
  camMsg('Đã chụp ' + photos.length + ' ảnh. Bấm "Chỉnh ảnh" để chỉnh.'); renderCamThumbs();
}
const thumbs = el('div', 'ph-scroll');
function renderCamThumbs() { thumbs.innerHTML = ''; photos.forEach((p, i) => { const t = el('div', 'ph-th' + (i === cur ? ' on' : '')); t.style.backgroundImage = 'url(' + p.thumb + ')'; t.onclick = () => { cur = i; setTab('edit'); }; thumbs.append(t); }); }
/* ----- thư viện dáng: chọn bối cảnh + thẻ ----- */
const scRow = el('div', 'ph-scroll'), cardRow = el('div', 'ph-scroll'), guideEl = el('div', 'ph-guide');
let samples = []; // ảnh mẫu của bạn: {id, url}
const DBN = 'phSamples';
const idb = () => new Promise((ok, no) => { const r = indexedDB.open('suaPhoto', 1); r.onupgradeneeded = () => r.result.createObjectStore(DBN, { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function loadSamples() {
  try { const db = await idb(); const all = await new Promise((ok) => { const q = db.transaction(DBN).objectStore(DBN).getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => ok([]); });
    samples.forEach((x) => URL.revokeObjectURL(x.url)); samples = all.map((r) => ({ id: r.id, url: URL.createObjectURL(r.blob), cap: r.cap || '' })); } catch (_) { samples = []; }
}
async function saveSample(file) { const db = await idb(); await new Promise((ok, no) => { const t = db.transaction(DBN, 'readwrite'); t.objectStore(DBN).add({ blob: file, cap: '' }); t.oncomplete = ok; t.onerror = () => no(t.error); }); }
async function delSample(id) { const db = await idb(); await new Promise((ok) => { const t = db.transaction(DBN, 'readwrite'); t.objectStore(DBN).delete(id); t.oncomplete = ok; t.onerror = ok; }); }
const inSamp = el('input'); inSamp.type = 'file'; inSamp.accept = 'image/*'; inSamp.multiple = true; inSamp.hidden = true; root.append(inSamp);
inSamp.onchange = async (e) => { const fs = [...e.target.files]; e.target.value = ''; for (const f of fs) { try { await saveSample(f); } catch (_) { camMsg('Không lưu được ảnh mẫu trong khung này.'); } } await loadSamples(); guide = { sc: 'mine', i: Math.max(0, samples.length - 1) }; userImg = samples.length ? samples[samples.length - 1].url : null; buildGuideUI(); drawOv(); };
function buildGuideUI() {
  scRow.innerHTML = ''; cardRow.innerHTML = '';
  SCENES.concat([{ id: 'mine', n: 'Ảnh mẫu của bạn', ic: '📁' }]).forEach((sc) => {
    const b = el('button', 'chip ph-sc' + (sc.id === guide.sc ? ' on' : ''), sc.ic + ' ' + sc.n);
    b.onclick = () => { guide = { sc: sc.id, i: 0 }; userImg = sc.id === 'mine' && samples[0] ? samples[0].url : null; ghostOn = true; buildGuideUI(); drawOv(); };
    scRow.append(b);
  });
  if (guide.sc === 'mine') {
    samples.forEach((m, i) => { const c = el('div', 'ph-gc' + (i === guide.i ? ' on' : '')); const im = el('img'); im.src = m.url; c.append(im, el('div', '', 'Mẫu ' + (i + 1))); c.onclick = () => { guide.i = i; userImg = m.url; buildGuideUI(); drawOv(); }; cardRow.append(c); });
    const add = el('button', 'chip', '＋ Thêm ảnh mẫu'); add.onclick = () => inSamp.click(); cardRow.append(add);
    if (samples[guide.i]) { const d = el('button', 'chip', '🗑 Xóa mẫu này'); d.onclick = async () => { await delSample(samples[guide.i].id); await loadSamples(); guide.i = 0; userImg = samples[0] ? samples[0].url : null; buildGuideUI(); drawOv(); }; cardRow.append(d); }
    return;
  }
  const sc = SCENES.find((x) => x.id === guide.sc);
  sc.cards.forEach((c, i) => { const w = el('div', 'ph-gc' + (i === guide.i ? ' on' : '')); w.innerHTML = thirdsCard(c, sc) + '<div>' + c.n + '</div>'; w.onclick = () => { guide.i = i; userImg = null; ghostOn = true; buildGuideUI(); drawOv(); }; cardRow.append(w); });
}
function renderGuide() {
  if (guide.sc === 'mine') { guideEl.innerHTML = userImg ? '<b>Ảnh mẫu của bạn</b> đang hiện mờ trên màn hình. Căn người theo mẫu rồi bấm 📸.' : '<b>Ảnh mẫu của bạn:</b> bấm "＋ Thêm ảnh mẫu" để nạp ảnh dáng muốn bắt chước. Ảnh được lưu ngay trong máy.'; return; }
  const sc = SCENES.find((x) => x.id === guide.sc) || SCENES[0], c = curCard(), [a, b, d, e] = c.box;
  const nc = (d - a) * (e - b);
  guideEl.innerHTML = '<b>Bối cảnh:</b> ' + sc.tip + '<div style="margin-top:6px"><b>' + c.n + ':</b> đặt người ở ' + nc + ' ô của lưới 3×3 (ô vàng).</div><b>Người được chụp làm theo:</b><ul>' + c.l.map((t) => '<li>' + t + '</li>').join('') + '</ul>';
}
loadSamples().then(() => { if (typeof buildGuideUI === 'function' && guide.sc === 'mine') buildGuideUI(); });
function buildCam() {
  pCam.innerHTML = ''; const bar = el('div', 'ph-row');
  const mk = (txt, fn, on) => { const b = el('button', 'chip' + (on ? ' on' : ''), txt); b.onclick = () => { fn(b); }; bar.append(b); return b; };
  mk('▦ Lưới 1/3', (b) => { grid = !grid; b.classList.toggle('on', grid); drawOv(); }, grid);
  mk('✚ Giữa', (b) => { center = !center; b.classList.toggle('on', center); drawOv(); }, center);
  mk('👤 Khung dáng', (b) => { ghostOn = !ghostOn; b.classList.toggle('on', ghostOn); drawOv(); }, ghostOn);
  mk('⏱ Hẹn giờ: tắt', (b) => { timer = timer === 0 ? 3 : timer === 3 ? 10 : 0; b.textContent = '⏱ Hẹn giờ: ' + (timer ? timer + 's' : 'tắt'); });
  mk('🔄 Lật camera', () => { facing = facing === 'user' ? 'environment' : 'user'; camStart(); });
  const sc = el('div', 'ph-sl'); sc.append(el('span', '', 'Cỡ khung dáng')); const r = el('input'); r.type = 'range'; r.min = 40; r.max = 95; r.value = ghostScale; r.oninput = () => { ghostScale = +r.value; drawOv(); }; sc.append(r, el('span', ''));
  const pt = el('button', 'chip', '🧑 Cam iPhone: thử Chân dung'); pt.onclick = () => { camMsg('Chọn "Chụp ảnh" trong bảng hiện ra. Nếu không thấy Chân dung, hãy chụp bằng app Camera rồi bấm "Chọn ảnh từ thư viện".'); inCap2.click(); };
  lensBar = el('div', 'ph-row'); lensBar.style.justifyContent = 'center'; lensBar.style.flexWrap = 'wrap'; [0.5, 1, 2, 5].forEach((v) => { const b = el('button', 'chip' + (v === lens ? ' on' : ''), v === 0.5 ? '📱 Cam gốc iPhone' : v + 'x'); b.dataset.v = v; b.style.minWidth = v === 0.5 ? '0' : '56px'; b.onclick = () => { if (v === 0.5) { camMsg('Đang mở camera iPhone — chụp xong ảnh sẽ về đây.'); inCap.click(); return; } lens = v; camStart(); }; lensBar.append(b); }); lensBar.append(pt);
  const sh = el('button', 'ph-shutter'); sh.onclick = shoot; sh.title = 'Chụp'; sh.textContent = '📸'; sh.style.fontSize = '30px';
  const alt = el('div', 'ph-row'); const b1 = el('button', 'pri', '📸 Mở camera máy (chụp thường)'); b1.onclick = () => inCap.click(); const b2 = el('button', 'chip', '🖼 Chọn ảnh từ thư viện'); b2.onclick = () => inPick.click(); alt.append(b1, b2);
  buildGuideUI();
  pCam.append(stage, lensBar, camMsgEl, sh, bar, sc, el('div', 'ph-hint', 'Chọn bối cảnh rồi chọn thẻ dáng: khung mờ và chữ hướng dẫn hiện trên màn hình, ô vàng là chỗ đặt người.'), scRow, cardRow, guideEl, poseTip, alt, el('div', 'ph-hint', 'Ảnh đã chụp / đã chọn:'), thumbs);
  drawOv(); renderCamThumbs();
}

/* ----- tab Chỉnh ảnh ----- */
const SL = [['exp', 'Sáng', -1, 1, 0.01], ['con', 'Tương phản', -1, 1, 0.01], ['temp', 'Ấm / lạnh', -1, 1, 0.01], ['sat', 'Bão hòa', -1, 1, 0.01], ['sh', 'Vùng tối', -1, 1, 0.01], ['hi', 'Vùng sáng', -1, 1, 0.01], ['vig', 'Viền tối', -0.5, 1, 0.01], ['sharp', 'Độ nét', 0, 1, 0.01]];
const prevC = el('canvas', 'ph-prev'); let raf = 0, showOrig = false, exp = null;
function schedule() { cancelAnimationFrame(raf); raf = requestAnimationFrame(drawPrev); }
async function drawPrev() {
  const ph = photos[cur]; if (!ph) return;
  prevC.width = ph.prev.width; prevC.height = ph.prev.height; const g = prevC.getContext('2d'); g.drawImage(ph.prev, 0, 0);
  if (showOrig) return;
  const P = finalParams(ph), L = await getLut(P.lut); if (photos[cur] !== ph) return;
  const img = g.getImageData(0, 0, prevC.width, prevC.height); renderImage(img, P, ph.auto ? ph.an : null, L); g.putImageData(img, 0, 0);
}
function renderEdit() {
  pEdit.innerHTML = ''; exp = null;
  if (!photos.length) { pEdit.append(el('div', 'ph-hint', 'Chưa có ảnh. Chụp ở tab "Chụp", hoặc chọn từ thư viện (chọn được nhiều ảnh cùng lúc).')); const b = el('button', 'pri', '🖼 Chọn ảnh từ thư viện'); b.onclick = () => inPick.click(); pEdit.append(b); return; }
  if (cur < 0 || cur >= photos.length) cur = 0; const ph = photos[cur];
  const row = el('div', 'ph-scroll'); photos.forEach((p, i) => { const t = el('div', 'ph-th' + (i === cur ? ' on' : '')); t.style.backgroundImage = 'url(' + p.thumb + ')'; t.onclick = () => { cur = i; renderEdit(); }; const x = el('b', '', '✕'); x.onclick = (e) => { e.stopPropagation(); photos.splice(i, 1); cur = Math.min(cur, photos.length - 1); renderEdit(); }; t.append(x); row.append(t); });
  const add = el('button', 'chip', '＋ Thêm ảnh'); add.onclick = () => inPick.click(); row.append(add);
  const cmp = el('button', 'chip', '👁 Giữ để xem ảnh gốc'); const on = (v) => { showOrig = v; schedule(); }; cmp.addEventListener('touchstart', (e) => { e.preventDefault(); on(true); }); cmp.addEventListener('touchend', () => on(false)); cmp.addEventListener('mousedown', () => on(true)); cmp.addEventListener('mouseup', () => on(false));
  const pre = el('div', 'ph-scroll'); PRESETS.forEach((p) => { const b = el('button', 'chip ph-pre' + (p.id === ph.preset ? ' on' : ''), p.n); b.onclick = () => { ph.preset = p.id; ph.strength = 1; [...pre.children].forEach((x) => x.classList.remove('on')); b.classList.add('on'); strengthR.value = 100; schedule(); }; pre.append(b); });
  const mkSl = (label, min, max, step, val, fn, show) => { const w = el('div', 'ph-sl'), v = el('span', '', show(val)); const r = el('input'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = val; r.oninput = () => { fn(+r.value); v.textContent = show(+r.value); schedule(); }; w.append(el('span', '', label), r, v); return { w, r }; };
  const st = mkSl('Độ mạnh phong cách', 0, 100, 1, Math.round(ph.strength * 100), (v) => { ph.strength = v / 100; }, (v) => v + '%'); const strengthR = st.r;
  const au = el('button', 'chip' + (ph.auto ? ' on' : ''), '✨ Tự cân chỉnh sáng/màu: ' + (ph.auto ? 'bật' : 'tắt')); au.onclick = () => { ph.auto = !ph.auto; au.classList.toggle('on', ph.auto); au.textContent = '✨ Tự cân chỉnh sáng/màu: ' + (ph.auto ? 'bật' : 'tắt'); schedule(); };
  const sls = el('div'); SL.forEach(([k, n, a, b, s]) => sls.append(mkSl(n, a, b, s, ph.adj[k], (v) => { ph.adj[k] = v; }, (v) => (v > 0 ? '+' : '') + Math.round(v * 100)).w));
  const acts = el('div', 'ph-row');
  const all = el('button', 'chip', '⇉ Áp cho tất cả ảnh'); all.onclick = () => { photos.forEach((p) => { p.preset = ph.preset; p.strength = ph.strength; p.auto = ph.auto; p.adj = { ...ph.adj }; }); msg.textContent = 'Đã áp phong cách "' + (PRESETS.find((x) => x.id === ph.preset) || {}).n + '" cho ' + photos.length + ' ảnh.'; };
  const rs = el('button', 'chip', '↺ Đặt lại'); rs.onclick = () => { ph.preset = 'nat'; ph.strength = 1; ph.auto = true; ph.adj = ADJ0(); renderEdit(); };
  acts.append(all, rs);
  const msg = el('div', 'ph-msg'); const save = el('button', 'pri', '💾 Xử lý & lưu ảnh này'); save.style.cssText = 'width:100%;padding:14px;margin-top:6px';
  const saveAll = el('button', 'chip', '💾 Xử lý & lưu tất cả (' + photos.length + ' ảnh)'); saveAll.style.cssText = 'width:100%;padding:12px;margin-top:6px';
  const res = el('div');
  save.onclick = () => exportPhotos([ph], msg, res, save); saveAll.onclick = () => exportPhotos(photos.slice(), msg, res, saveAll);
  pEdit.append(row, prevC, el('div', 'ph-row'), cmp, el('div', 'ph-hint', 'Phong cách:'), pre, st.w, au, sls, acts, save, photos.length > 1 ? saveAll : el('span'), msg, res);
  schedule();
}
async function exportPhotos(list, msg, res, btn) {
  res.innerHTML = ''; const files = []; btn.disabled = true;
  try {
    for (let i = 0; i < list.length; i++) {
      const ph = list[i]; msg.textContent = 'Đang xử lý ảnh ' + (i + 1) + '/' + list.length + '… (ảnh lớn có thể mất vài giây)';
      await new Promise((r) => setTimeout(r, 30));
      const c = await decode(ph.file, 4096, 12.5e6), g = c.getContext('2d'), P = finalParams(ph), L = await getLut(P.lut);
      const img = g.getImageData(0, 0, c.width, c.height); renderImage(img, P, ph.auto ? ph.an : null, L); g.putImageData(img, 0, 0);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.95));
      files.push(new File([blob], ph.name.replace(/\.[a-z0-9]+$/i, '') + '-edit.jpg', { type: 'image/jpeg' })); c.width = c.height = 1;
    }
  } catch (e) { msg.textContent = 'Lỗi khi xử lý: ' + (e && e.message || e); btn.disabled = false; return; }
  btn.disabled = false; msg.textContent = 'Đã xử lý xong ' + files.length + ' ảnh. Bấm nút xanh bên dưới để lưu.';
  const big = el('button', 'pri', '💾 LƯU ' + files.length + ' ẢNH VÀO ĐIỆN THOẠI'); big.style.cssText = 'width:100%;padding:16px;font-size:16px;margin-top:8px';
  big.onclick = async () => {
    try {
      if (navigator.canShare && navigator.canShare({ files })) { await navigator.share({ files, title: 'Ảnh đã chỉnh' }); msg.textContent = 'Đã mở bảng chia sẻ. Chọn "Lưu ' + (files.length > 1 ? files.length + ' ảnh' : 'hình ảnh') + '" để vào ứng dụng Ảnh.'; return; }
    } catch (e) { if (e && e.name === 'AbortError') { msg.textContent = 'Bạn đã đóng bảng chia sẻ. Bấm lại để lưu.'; return; } msg.textContent = 'Bảng chia sẻ lỗi (' + (e && e.name) + '). Thử cách khác bên dưới.'; }
    try { const cap = window.claude && (await window.claude.use('downloads')); if (cap) { for (const f of files) await cap.save({ filename: f.name, data: f }); msg.textContent = 'Đã gửi lệnh tải ' + files.length + ' ảnh. Kiểm tra Tệp > Tải về.'; return; } } catch (_) { }
    msg.textContent = 'Máy này không cho lưu từ trang này. Dùng "Mở ảnh ở tab mới" rồi nhấn giữ ảnh để lưu.';
  };
  res.append(big);
  files.forEach((f, i) => { const b = el('button', 'chip', 'Mở ảnh ' + (i + 1) + ' ở tab mới (nhấn giữ để lưu)'); b.style.marginTop = '6px'; b.onclick = () => window.open(URL.createObjectURL(f), '_blank'); res.append(b); });
}
buildCam(); pEdit.hidden = true;

/* để kiểm thử */
export const _test = { analyze, renderImage, finalParams, parseCube, PRESETS, POSES, ADJ0 };
/* mở thẳng vào mục chụp ảnh */
$('#bPhoto').onclick();
