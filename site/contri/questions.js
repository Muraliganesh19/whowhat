// The countries for Who Da Contri?, and how a game picks from them. The page loads this as a plain script, and the tests and dev/photos.mjs
// load it in Node. To add a country, add a line and run `npm run photos`, which fetches its three photos. A line has:
//   the country, and its part of the world
//   three pictures, in the order they are shown: a famous person, a food, and a thing the country is famous for. Each is [caption, photo, cut].
//     photo: the name of a file on Wikimedia Commons that is in the public domain or has a CC0, CC BY or CC BY-SA license
//     cut: where to cut it, if not from the middle: [x, y, zoom]. x and y are the middle of the cut in percent, and zoom 2 takes half the width
//   its neighbors, or countries that are easy to mix up with it: the wrong answers in a Tricky game. They don't need a line of their own
//   countries that are never offered beside it, because one of its pictures could be from there too
// Look at every photo before you add it: the right thing, sharp, and no flag, team shirt or writing that gives the country away.
const COUNTRIES = (() => {
  const AM='Americas', EU='Europe', AF='Africa', AS='Asia', OC='Oceania';

  const ROWS = [
    ['Brazil', AM, ['Gisele Bündchen, model','Gisele_Bundchen2.jpg'], ['Pão de queijo, cheese bread','Cheesebread.jpg'], ['Christ the Redeemer','Christ_the_Redeemer_-_Cristo_Redentor.jpg',[50,28,1]],
      ['Colombia','Peru','Chile','Venezuela','Bolivia'], ['Portugal','Argentina']],
    ['Argentina', AM, ['Lionel Messi, footballer','Lionel_Messi_NE_Revolution_Inter_Miami_7.9.25-178_(cropped_2).jpg',[50,32,1.6]], ['Alfajores','AlfajoresP1115215_02.jpg'], ['Tango','Tango_Porteño.jpg'],
      ['Brazil','Chile','Colombia','Bolivia','Venezuela'], ['Uruguay','Paraguay','Peru','Spain']],
    ['Colombia', AM, ['Shakira, singer','2023-11-16_Gala_de_los_Latin_Grammy,_03_(cropped)02.jpg'], ['Bandeja paisa','Bandeja_paisa,_plato_Colombiano.jpg'], ['Emeralds','Béryl_var._émeraude_sur_gangue_(Muzo_Mine_Boyaca_-_Colombie)_2.jpg'],
      ['Ecuador','Peru','Mexico','Argentina','Panama'], ['Brazil','Venezuela','Spain','Lebanon']],
    ['Peru', AM, ['Mario Vargas Llosa, writer','Mario_Vargas_Llosa_LCCN2020733847_(cropped).png',[48,36,1.4]], ['Ceviche','Cebiche_de_corvina.JPG'], ['Machu Picchu','Machu_Picchu,_2023_(012).jpg'],
      ['Bolivia','Colombia','Argentina','Brazil','Venezuela'], ['Ecuador','Chile','Mexico','Spain']],
    ['Mexico', AM, ['Frida Kahlo, painter','Frida_Kahlo,_by_Guillermo_Kahlo.jpg'], ['Tacos','001_Tacos_de_carnitas,_carne_asada_y_al_pastor.jpg'], ['Chichén Itzá','Chichen_Itza_3.jpg'],
      ['Cuba','Colombia','Peru','Costa Rica','Ecuador'], ['Guatemala','Honduras','United States']],
    ['Canada', AM, ['Céline Dion, singer','Céline_Dion._La_Plenitude_Arena,_París._2026._06_(cropped).jpg',[52,24,1.6]], ['Poutine','Food_at_WIkimanian_2017_02.jpg'], ['Mounties','RCMP_Musical_Ride_(August_2005).jpg'],
      ['United States','United Kingdom','Ireland','Australia','New Zealand'], ['France','Belgium','Switzerland']],
    ['United States', AM, ['Oprah Winfrey, TV host','Oprah_Winfrey_2016.jpg'], ['Hamburger','RedDot_Burger.jpg'], ['Statue of Liberty','Front_view_of_Statue_of_Liberty_(cropped).jpg',[50,24,1]],
      ['Canada','United Kingdom','Jamaica','Bahamas','Australia'], ['France','Germany','Mexico']],
    ['Jamaica', AM, ['Usain Bolt, sprinter','25th_Laureus_World_Sports_Awards_-_Red_Carpet_-_Usain_Bolt_-_240422_190142_(cropped).jpg',[52,24,1.7]], ['Jerk chicken','BBQJerk_Chicken.jpg'], ['Dunn’s River Falls','Dunns_River_Falls_climb.JPG'],
      ['Bahamas','Barbados','Trinidad and Tobago','Cuba','Haiti'], []],
    ['United Kingdom', EU, ['Rowan Atkinson, Mr. Bean','Rowan_Atkinson,_2011.jpg',[42,42,1.25]], ['Fish and chips','Fish_and_chips_blackpool.jpg'], ['Big Ben','Elizabeth_Tower_and_the_north_front_of_the_Palace_of_Westminster,_London.jpg'],
      ['Netherlands','Belgium','Denmark','United States','Canada'], ['Ireland','Australia','New Zealand']],
    ['Ireland', EU, ['Cillian Murphy, actor','Cillian_Murphy_at_the_London_premier_of_Steve_in_September_2025_(cropped).jpg'], ['Irish stew','Irish_Beef_Stew_(34046928633).jpg'], ['Cliffs of Moher','Cliffs-Of-Moher-OBriens-From-South.JPG'],
      ['Iceland','Norway','Denmark','Netherlands','New Zealand'], ['United Kingdom']],
    ['France', EU, ['Zinedine Zidane, footballer','Zinedine_Zidane_by_Tasnim_01.jpg'], ['Croissant','Croissant-Petr_Kratochvil.jpg'], ['Eiffel Tower','Tour_Eiffel_Wikimedia_Commons_(cropped).jpg',[50,28,1]],
      ['Italy','Switzerland','Germany','Portugal','Luxembourg'], ['Algeria','Austria','Belgium','Spain']],
    ['Spain', EU, ['Rafael Nadal, tennis player','Rafael_Nadal_en_2024_(cropped).jpg',[42,28,1.9]], ['Paella','01_Paella_Valenciana_original.jpg'], ['Sagrada Família','Fachada_de_la_Sagrada_Familia_-_2026_-_a.jpg'],
      ['Portugal','Italy','France','Greece','Morocco'], []],
    ['Portugal', EU, ['Cristiano Ronaldo, footballer','Cristiano_Ronaldo_with_Al_Nassr,_19_September_2023_-_23.jpg',[46,0,1.7]], ['Pastéis de nata','Pasteis_de_Belem.jpg',[42,64,1.25]], ['Lisbon tram','Lisbon-Day3-1_(34184431096).jpg',[72,70,1.8]],
      ['Italy','France','Greece','Morocco','Croatia'], ['Spain','Brazil']],
    ['Italy', EU, ['Luciano Pavarotti, opera singer','Luciano_Pavarotti_2004.jpg'], ['Pizza','Neapolitan_pizza_at_Trappica_(48701940197).jpg'], ['Colosseum','Colosseo_2020.jpg'],
      ['Spain','Greece','France','Malta','Croatia'], []],
    ['Germany', EU, ['Ludwig van Beethoven, composer','Joseph_Karl_Stieler\'s_Beethoven_mit_dem_Manuskript_der_Missa_solemnis.jpg'], ['Pretzels','BrezelnSalz02_(cropped).JPG'], ['Brandenburg Gate','Brandenburger_Tor_abends.jpg'],
      ['Netherlands','Poland','Denmark','Czechia','Hungary'], ['Austria','Switzerland','Belgium']],
    ['Netherlands', EU, ['Vincent van Gogh, painter','Vincent_van_Gogh_-_Self-Portrait_-_Google_Art_Project_(454045).jpg'], ['Stroopwafels','Stroopwafels_01.jpg'], ['Windmills at Kinderdijk','KinderdijkMolens02.jpg'],
      ['Germany','Denmark','Luxembourg','Sweden','United Kingdom'], ['France','Belgium']],
    ['Switzerland', EU, ['Roger Federer, tennis player','Roger_Federer_2015_(cropped).jpg'], ['Cheese fondue','Fondue_dish.jpg'], ['The Matterhorn','Matterhorn_from_Domhütte_-_2.jpg'],
      ['Austria','Germany','Slovenia','Luxembourg','Czechia'], ['France','Italy','Liechtenstein','South Africa']],
    ['Austria', EU, ['Wolfgang Amadeus Mozart, composer','The_Mozart_Family_-_Wolfgang_Amadeus_Mozart_headshot.jpg'], ['Wiener schnitzel','Wiener-Schnitzel02.jpg'], ['Schönbrunn Palace','Wien_-_Schloss_Schönbrunn.JPG'],
      ['Switzerland','Hungary','Czechia','Slovenia','Poland'], ['Germany','Italy']],
    ['Sweden', EU, ['Zlatan Ibrahimović, footballer','Zlatan_Ibrahimović_nyc.jpg'], ['Cinnamon bun','Cinnamon_roll_in_Stockholm.jpg'], ['Dala horse','Dalahäst-lightbox.jpg'],
      ['Netherlands','Iceland','Estonia','Germany','Poland'], ['Norway','Denmark','Finland','Croatia','Bosnia and Herzegovina']],
    ['Iceland', EU, ['Björk, singer','Bjork_Orkestral_Paris_(cropped).png',[50,20,1.7]], ['Skyr','Skyr.is_með_vanillu.jpg'], ['Strokkur geyser','Strokkur_Geysir_(14135319580)_(cropped).jpg'],
      ['Norway','Finland','Ireland','Denmark','Estonia'], []],
    ['Poland', EU, ['Marie Curie, scientist','Marie_Curie_c._1920s.jpg'], ['Pierogi','Pierogi_z_masłem_-_2023.03.31.jpg'], ['Wawel Castle','Wawel_(4).jpg'],
      ['Czechia','Hungary','Germany','Romania','Austria'], ['France','Ukraine','Slovakia','Russia','Lithuania']],
    ['Greece', EU, ['Giannis Antetokounmpo, basketball player','Giannis_Antetokounmpo_(51915153421)_(cropped).jpg',[39,16,1.9]], ['Greek salad','Greece_Food_Horiatiki.JPG'], ['The Parthenon','The_Parthenon_in_Athens.jpg'],
      ['Italy','Croatia','Malta','Spain','Albania'], ['Turkey','Cyprus','Nigeria','Bulgaria','United States']],
    ['Russia', EU, ['Yuri Gagarin, first person in space','Yuri_Gagarin_with_awards_(cropped)_2.jpg',[48,32,1.4]], ['Caviar','Caviar_spoons.jpg'], ['Matryoshka dolls','Russian-Matroshka.jpg'],
      ['Finland','Poland','Mongolia','Romania','Estonia'], ['Ukraine','Belarus','Kazakhstan','Iran']],
    ['Turkey', AS, ['Nusret Gökçe, “Salt Bae”','Salt_Bae.png',[52,36,1.4]], ['Turkish delight','Confiserie_orientale_berlin_lokum_minze.jpg'], ['Balloons over Cappadocia','Cappadocia_balloon_trip,_Ortahisar_Castle_(11893715185).jpg'],
      ['Egypt','Jordan','Morocco','Georgia','Italy'], ['Greece','Cyprus','Germany','Bulgaria','Iran']],
    ['Egypt', AF, ['Mohamed Salah, footballer','Mohamed_Salah,_Liverpool_FC_gegen_1._FSV_Mainz_05_(Testspiel_23._Juli_2021)_26.jpg',[52,18,1.9]], ['Koshary','Egyptian_food_Koshary.jpg'], ['Pyramids of Giza','Pyramids_of_the_Giza_Necropolis.jpg'],
      ['Morocco','Tunisia','Jordan','Saudi Arabia','Algeria'], ['Sudan']],
    ['South Africa', AF, ['Nelson Mandela, president','Nelson_Mandela_1994.jpg',[55,42,1.2]], ['Bobotie','Bobotie,_South_African_dish.jpg'], ['Table Mountain','Table_Mountain_DanieVDM.jpg'],
      ['Kenya','Zimbabwe','Ghana','Botswana','Nigeria'], []],
    ['Kenya', AF, ['Lupita Nyong’o, actor','LupitaNyongo-byPhilipRomano3.jpg'], ['Ugali and greens','Plate_of_ugali_with_creamed_spinach.jpg'], ['Nairobi National Park','A_giraffe_the_tallest_animal_in_Kenya_at_Nairobi_National_Park_with_a_background_of_Britam_Tower_the_tallest_building_in_Kenya.jpg'],
      ['Ethiopia','Ghana','South Africa','Nigeria','Senegal'], ['Tanzania','Uganda','Mexico']],
    ['Nigeria', AF, ['Burna Boy, singer','Burna_Boy_in_2025.jpg'], ['Jollof rice','Jollof_Rice_with_Stew.jpg'], ['Benin Bronzes','Benin_brass_plaque_03_(cropped).jpg',[50,30,1]],
      ['Kenya','South Africa','Cameroon','Ethiopia','Angola'], ['Ghana','Senegal','Benin']],
    ['Morocco', AF, ['Achraf Hakimi, footballer','Achraf_Hakimi_Morocco_v_Norway_7_June_2026-32.jpg',[52,26,1.8]], ['Tajine','Tajine_marocain.jpg'], ['Chefchaouen, the blue town','Chefchaouen-the-blue-city-of-morocco-with-palm-trees-and-the-mountain-view-in-the-backrgound.jpg'],
      ['Egypt','Jordan','Turkey','Lebanon','Libya'], ['Algeria','Tunisia','Spain','France']],
    ['India', AS, ['Sachin Tendulkar, cricketer','The_cricket_legend_Sachin_Tendulkar_at_the_Oval_Maidan_in_Mumbai_During_the_Duke_and_Duchess_of_Cambridge_Visit(26271019082).jpg'], ['Masala dosa','Masala_Dosa_2023.jpg'], ['Taj Mahal','Taj_Mahal_(Edited).jpeg'],
      ['Pakistan','Bangladesh','Nepal','Maldives','Iran'], ['Sri Lanka']],
    ['Pakistan', AS, ['Malala Yousafzai, Nobel Prize winner','Malala_at_the_2026_Nobel_Peace_Prize_Ceremony_(cropped).jpg',[45,26,1.5]], ['Chapli kebab','Chapli_Kebab.jpg'], ['Truck art','Pakistani_truck.jpg'],
      ['Bangladesh','Iran','Nepal','Uzbekistan','Turkey'], ['India','Afghanistan','United Kingdom']],
    ['Sri Lanka', AS, ['Jacqueline Fernandez, actor','Jacqueline_Fernandez_in_2025.jpg',[52,20,1.8]], ['Kottu','Chicken_Kottu.jpg'], ['Sigiriya, the Lion Rock','Sigiriya_(141688197).jpeg'],
      ['Bangladesh','Nepal','Pakistan','Myanmar','Maldives'], ['India','Bahrain']],
    ['China', AS, ['Yao Ming, basketball player','Yao_Ming_in_2014_(cropped).jpg',[48,24,2]], ['Xiaolongbao','A_Xiaolongbao_from_The_Modern_Shanghai.jpg'], ['Great Wall of China','The_Great_Wall_of_China_at_Jinshanling-edit.jpg'],
      ['South Korea','Japan','Mongolia','Vietnam','Thailand'], ['Singapore','Malaysia','United States']],
    ['Japan', AS, ['Naomi Osaka, tennis player','Naomi_Osaka_(2025_DC_Open)_01_(cropped).jpg',[45,32,1.4]], ['Sushi','Sushi_platter.jpg'], ['Mount Fuji','View_of_Mount_Fuji_from_Ōwakudani_20211202.jpg'],
      ['South Korea','China','Vietnam','Thailand','Philippines'], ['United States','Haiti']],
    ['South Korea', AS, ['Psy, “Gangnam Style” singer','PSY_EMTV_logo_27_(8198008711).jpg',[48,30,1.4]], ['Bibimbap','Dolsot-bibimbap.jpg'], ['Hanbok','Korea_Spring_of_Insadong_23_(13326968084).jpg',[50,28,1]],
      ['Japan','China','Mongolia','Vietnam','Thailand'], ['North Korea']],
    ['Thailand', AS, ['Lisa from Blackpink','20240314_Lisa_Manoban_07.jpg'], ['Pad thai','Phat_Thai_kung_Chang_Khien_street_stall.jpg'], ['Wat Arun','เจดีย์ประธานทรงปรางค์วัดอรุณ2.jpg'],
      ['Vietnam','Malaysia','Indonesia','Philippines','Myanmar'], ['South Korea','Cambodia','Laos']],
    ['Philippines', AS, ['Manny Pacquiao, boxer','Former_senator_Manny_Pacquiao_speaks_in_event_(10-01-2025)_(cropped).jpg'], ['Halo-halo','Halo-Halo.jpg'], ['Jeepney','Jeepney,_Magallanes_Drive,_Intramuros,_2018_(02).jpg'],
      ['Indonesia','Malaysia','Thailand','Vietnam','Myanmar'], []],
    ['Indonesia', AS, ['Iko Uwais, action star','Iko_Uwais_2016.jpg'], ['Nasi goreng','Nasi_Goreng_Kampung_(11967588375).jpg'], ['Borobudur','Pradaksina.jpg'],
      ['Philippines','Thailand','Vietnam','Myanmar','Cambodia'], ['Malaysia','Singapore','Brunei','Netherlands']],
    ['Australia', OC, ['Steve Irwin, crocodile hunter','Steve_Irwin_December_2005_(4x5_cropped).jpg',[45,28,1.6]], ['Lamingtons','Mocha_Flake_amingtons.jpg'], ['Sydney Opera House','Sydney_opera_house_side_view.jpg'],
      ['South Africa','United Kingdom','Canada','United States','Papua New Guinea'], ['New Zealand']],
    ['New Zealand', OC, ['Peter Jackson, film director','Peter_Jackson_SDCC_2014.jpg'], ['Pavlova','Pavlova_dessert.JPG'], ['Kiwi','TeTuatahianui.jpg'],
      ['Ireland','South Africa','Canada','Fiji','United Kingdom'], ['Australia']]
  ];
  const ALL = ROWS.map(([name,part,who,eat,thing,near,not]) => ({name, part, pics:[who,eat,thing].map(([t,file,cut]) => ({t, file, cut:cut||[50,50,1]})), near, not}));

  const find = name => ALL.find(x=>x.name===name);
  const the = name => (/^(United|Netherlands|Philippines|Bahamas)/.test(name) ? 'the ' : '')+name;                 // in a sentence: it's the Netherlands
  const mix = a => { a=[...a]; for (let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };

  // Three wrong answers. Easy: from other parts of the world, and as far as possible each from a different one. Tricky: from the country's own list.
  function wrong(c, level){
    if (level==='tricky') return mix(c.near.filter(x=>!c.not.includes(x))).slice(0,3);
    const L=mix(ALL.filter(x=>x.part!==c.part && !c.not.includes(x.name) && !x.not.includes(c.name))), out=[];
    while (out.length<3) out.push(L.find(x=>!out.includes(x) && !out.some(y=>y.part===x.part)) || L.find(x=>!out.includes(x)));
    return out.map(x=>x.name);
  }
  // One more country, from a part of the world the game hasn't used much. It's one this device hasn't had if there is any. After that it's one
  // of the half it had longest ago: not simply the oldest, or old games would come back just as they were.
  // seen: the names it has had, oldest first. a is the place of the right answer in opts, by the toss of a die.
  function pick(used, level, seen){
    const all = ALL.filter(x=>!used.some(q=>q.c===x.name)), fresh = all.filter(x=>!seen.includes(x.name));
    const from = fresh.length ? fresh : all.sort((p,q)=>seen.indexOf(p.name)-seen.indexOf(q.name)).slice(0,Math.ceil(all.length/2));
    const c = from.map(x=>({x, same:used.filter(q=>find(q.c).part===x.part).length/ALL.filter(y=>y.part===x.part).length, luck:Math.random()})).sort((p,q)=>p.same-q.same || p.luck-q.luck)[0].x;
    const opts=wrong(c,level), a=Math.floor(Math.random()*4); opts.splice(a,0,c.name);
    return {c:c.name, opts, a};
  }
  const make = (n, level, seen=[]) => { const out=[]; while (out.length<n) out.push(pick(out,level,seen)); return out; };
  const swap = (used, level, seen=[]) => pick(used,level,seen);           // for when a country has already been on screen
  return {ALL, find, the, make, swap};
})();
if (typeof module!=='undefined') module.exports=COUNTRIES;
