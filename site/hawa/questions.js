// The cricketers for IPL HAWA, and how a game picks from them. The page loads this as a plain script, and the tests load it in Node.
// To add a player, add a line:
//   his name
//   his IPL teams, in order, with the short names from TEAMS. A team counts when he has played a match for it. When he comes back to a team, it is
//     there again, and a year without a match doesn't matter. At most six, so that they fit on a phone
//   what he does (B, W, A, F or S, see ROLES), and his country
//   what he is famous for: at most 62 characters, without his own name, and true for nobody else on the list. Give the season, so that it stays
//     true: "in 2016" instead of "the most ever". Only friendly things, about his cricket
// The wrong names come from the teams, so there is no list of those.
// His photo, if he has one, is in dev/faces.js. A game can ask for him in words, or show the photo: his eyes, then his lips, then his face.
// Teams and numbers were checked against the match records of cricsheet.org, up to the final of IPL 2026. After a season, add the new
// teams, and then change UPTO, which the setup screen shows.
const CRICKETERS = (() => {
  const UPTO='IPL 2026';
  // The teams: name, and the color of its tag and of the text on it. A team that changed its name is there once, under today's name
  const TEAMS = {
    CSK:['Chennai Super Kings','#ffd60a','#000'],  DC:['Delhi Capitals','#0a5fb4','#fff'],         GT:['Gujarat Titans','#1b2440','#f3cf7a'],
    KKR:['Kolkata Knight Riders','#4b2a7b','#fff'], LSG:['Lucknow Super Giants','#3cc3e6','#000'], MI:['Mumbai Indians','#0b3a82','#fff'],
    PBKS:['Punjab Kings','#f2f2f2','#b00f1c'],     RCB:['Royal Challengers Bengaluru','#c4121f','#fff'], RR:['Rajasthan Royals','#d3176f','#fff'],
    SRH:['Sunrisers Hyderabad','#ff8226','#000'],
    // these are gone
    DCH:['Deccan Chargers','#5b6b7c','#fff'],      GL:['Gujarat Lions','#ffb11f','#000'],          KTK:['Kochi Tuskers Kerala','#8a3f9e','#fff'],
    PWI:['Pune Warriors India','#9adcf0','#000'],  RPS:['Rising Pune Supergiant','#a3208f','#fff']
  };
  const ROLES = {B:'Batter', W:'Wicketkeeper-batter', A:'All-rounder', F:'Fast bowler', S:'Spin bowler'};
  const IN='India', AU='Australia', SA='South Africa', WI='West Indies', EN='England', NZ='New Zealand', SL='Sri Lanka';

  const ROWS = [
    // India
    ['Virat Kohli', 'RCB', 'B', IN, 'Scored 973 runs in one season, in 2016'],
    ['Rohit Sharma', 'DCH MI', 'B', IN, 'Won five titles as captain, the first in 2013'],
    ['MS Dhoni', 'CSK RPS CSK', 'W', IN, 'Fans call him Thala, or Captain Cool'],
    ['Ravindra Jadeja', 'RR KTK CSK GL CSK RR', 'A', IN, 'Hit a six and a four off the last two balls of the 2023 final'],
    ['Shikhar Dhawan', 'DC MI DCH SRH DC PBKS', 'B', IN, 'Hit hundreds in two matches in a row, in 2020'],
    ['Ravichandran Ashwin', 'CSK RPS PBKS DC RR CSK', 'S', IN, 'The first to be retired out in the IPL, in 2022'],
    ['Bhuvneshwar Kumar', 'PWI SRH RCB', 'F', IN, 'Won the Purple Cap two years in a row, 2016 and 2017'],
    ['Robin Uthappa', 'MI RCB PWI KKR RR CSK', 'B', IN, 'Won the Orange Cap in 2014, with 660 runs'],
    ['Suresh Raina', 'CSK GL CSK', 'B', IN, 'Fans call him Mr. IPL'],
    ['Ambati Rayudu', 'MI CSK', 'B', IN, 'Won six titles, three with each of his teams'],
    ['Sanju Samson', 'RR DC RR CSK', 'W', IN, 'Hit a hundred in his first match as captain, in 2021'],
    ['Yuzvendra Chahal', 'MI RCB RR PBKS', 'S', IN, 'The first to take 200 IPL wickets, in 2024'],
    ['Suryakumar Yadav', 'MI KKR MI', 'B', IN, 'Scored 25 or more in all his 16 matches of 2025'],
    ['Axar Patel', 'PBKS DC', 'A', IN, 'Took a hat-trick against Gujarat Lions, in 2016'],
    ['Yusuf Pathan', 'RR KKR SRH', 'A', IN, 'Player of the match in the first final ever, in 2008'],
    ['Wriddhiman Saha', 'KKR CSK PBKS SRH GT', 'W', IN, 'The first to hit a hundred in a final, in 2014'],
    ['Harbhajan Singh', 'MI CSK KKR', 'S', IN, 'Took five wickets for 18 runs against Chennai, in 2011'],
    ['Amit Mishra', 'DC DCH SRH DC LSG', 'S', IN, 'Took three hat-tricks, for three different teams'],
    ['Hardik Pandya', 'MI GT MI', 'A', IN, 'Captained a brand-new team to the title, in 2022'],
    ['KL Rahul', 'RCB SRH RCB PBKS LSG DC', 'B', IN, 'Hit a fifty off 14 balls against Delhi, in 2018'],
    ['Jasprit Bumrah', 'MI', 'F', IN, 'His first IPL wicket was Virat Kohli, in 2013'],
    ['Krunal Pandya', 'MI LSG RCB', 'A', IN, 'Player of the match in two finals, in 2017 and 2025'],
    ['Gautam Gambhir', 'DC KKR DC', 'B', IN, 'Captained his team to the title in 2012 and 2014'],
    ['Shreyas Iyer', 'DC KKR PBKS', 'B', IN, 'Captained three different teams to a final'],
    ['Rishabh Pant', 'DC LSG', 'W', IN, 'Bought for 27 crore rupees, for the 2025 season'],
    ['Ishan Kishan', 'GL MI SRH', 'W', IN, 'Hit a hundred in his first match for Hyderabad, in 2025'],
    ['Shubman Gill', 'KKR GT', 'B', IN, 'Hit three hundreds and won the Orange Cap, in 2023'],
    ['Mohammed Shami', 'KKR DC PBKS GT SRH LSG', 'F', IN, 'Won the Purple Cap in 2023, with 28 wickets'],
    ['Mohammed Siraj', 'SRH RCB GT', 'F', IN, 'The first to bowl two maidens in one match, in 2020'],
    ['Rahul Tewatia', 'RR PBKS DC RR GT', 'A', IN, 'Hit five sixes in one over after a slow start, in 2020'],
    ['Harshal Patel', 'RCB DC RCB PBKS SRH', 'F', IN, 'Won the Purple Cap in 2021 and 2024'],
    ['Kuldeep Yadav', 'KKR DC', 'S', IN, 'Took four wickets against his old team twice, in 2022'],
    ['Murali Vijay', 'CSK DC PBKS CSK', 'B', IN, 'Scored 95 in the 2011 final'],
    ['Virender Sehwag', 'DC PBKS', 'B', IN, 'Hit 122 in a playoff against Chennai, in 2014'],
    ['Arshdeep Singh', 'PBKS', 'F', IN, 'Broke the middle stump with two balls in a row, in 2023'],
    ['Varun Chakaravarthy', 'PBKS KKR', 'S', IN, 'Was an architect before he became a mystery bowler'],
    ['Yashasvi Jaiswal', 'RR', 'B', IN, 'Hit a fifty off just 13 balls, in 2023'],
    ['Vaibhav Sooryavanshi', 'RR', 'B', IN, 'Hit 72 sixes in one season, in 2026'],
    ['Riyan Parag', 'RR', 'B', IN, 'Hit six sixes in a row, across two overs, in 2025'],
    ['Prithvi Shaw', 'DC', 'B', IN, 'Hit six fours in the first over of a match, in 2021'],
    ['Sachin Tendulkar', 'MI', 'B', IN, 'Won the Orange Cap in 2010, with 618 runs'],
    ['Rahul Dravid', 'RCB RR', 'B', IN, 'Fans call him The Wall'],
    ['Sourav Ganguly', 'KKR PWI', 'B', IN, 'Fans call him Dada, which means elder brother'],
    ['Anil Kumble', 'RCB', 'S', IN, 'Took five wickets for just 5 runs, in 2009'],
    ['Rinku Singh', 'KKR', 'B', IN, 'Hit five sixes in a row to win a match, in 2023'],
    ['Rajat Patidar', 'RCB', 'B', IN, 'Captained Bengaluru to its first title, in 2025'],
    ['Sai Sudharsan', 'GT', 'B', IN, 'Won the Orange Cap in 2025, with 759 runs'],
    ['Abhishek Sharma', 'DC SRH', 'B', IN, 'Hit 141 against Punjab, in 2025'],
    ['Ruturaj Gaikwad', 'CSK', 'B', IN, 'Won the Orange Cap in 2021, with 635 runs'],
    ['Venkatesh Iyer', 'KKR RCB', 'B', IN, 'Bought for 23.75 crore rupees, for the 2025 season'],
    ['Prasidh Krishna', 'KKR RR GT', 'F', IN, 'Won the Purple Cap in 2025, with 25 wickets'],
    ['Pragyan Ojha', 'DCH MI', 'S', IN, 'Won the Purple Cap in 2010, with 21 wickets'],
    ['RP Singh', 'DCH KTK MI RCB RPS', 'F', IN, 'Won the Purple Cap in 2009, with 23 wickets'],
    ['Mohit Sharma', 'CSK PBKS CSK DC GT DC', 'F', IN, 'Won the Purple Cap in 2014, with 23 wickets'],
    ['Piyush Chawla', 'PBKS KKR CSK MI', 'S', IN, 'Hit the winning runs in the 2014 final'],
    // from abroad
    ['Sunil Narine', 'KKR', 'A', WI, 'Named most valuable player in 2012, 2018 and 2024'],
    ['Kieron Pollard', 'MI', 'A', WI, 'Hit 87 off 34 balls to chase down 219, in 2021'],
    ['Dwayne Bravo', 'MI CSK GL CSK', 'A', WI, 'Won the Purple Cap in 2013 and 2015'],
    ['Chris Gayle', 'KKR RCB PBKS', 'B', WI, 'Hit 175 not out in one innings, in 2013'],
    ['Andre Russell', 'DC KKR', 'A', WI, 'Hit 52 sixes in one season, in 2019'],
    ['Nicholas Pooran', 'PBKS SRH LSG', 'W', WI, 'Hit a fifty off 15 balls against Bengaluru, in 2023'],
    ['David Warner', 'DC SRH DC', 'B', AU, 'Won the Orange Cap in 2015, 2017 and 2019'],
    ['Shane Watson', 'RR RCB CSK', 'A', AU, 'Hit 117 not out in the 2018 final'],
    ['Steve Smith', 'PWI RR RPS RR DC', 'B', AU, 'Captained Pune in the 2017 final, lost by one run'],
    ['Adam Gilchrist', 'DCH PBKS', 'W', AU, 'Captained his team to the title in 2009'],
    ['Pat Cummins', 'KKR DC KKR SRH', 'F', AU, 'Hit a fifty off 14 balls against Mumbai, in 2022'],
    ['Shane Warne', 'RR', 'S', AU, 'Captain and coach of the first champions, in 2008'],
    ['Mitchell Starc', 'RCB KKR DC', 'F', AU, 'Player of the match in the 2024 final'],
    ['Michael Hussey', 'CSK MI CSK', 'B', AU, 'Fans call him Mr. Cricket'],
    ['Shaun Marsh', 'PBKS', 'B', AU, 'Won the first Orange Cap ever, in 2008'],
    ['Travis Head', 'RCB SRH', 'B', AU, 'Hit a hundred off 39 balls against Bengaluru, in 2024'],
    ['Matthew Hayden', 'CSK', 'B', AU, 'Hit 93 with a short bat called the Mongoose, in 2010'],
    ['Cameron Green', 'MI RCB KKR', 'A', AU, 'Bought for 25.20 crore rupees, for the 2026 season'],
    ['AB de Villiers', 'DC RCB', 'B', SA, 'Fans call him Mr. 360, for shots all around the ground'],
    ['Faf du Plessis', 'CSK RPS CSK RCB DC', 'B', SA, 'Scored 86 in the 2021 final'],
    ['David Miller', 'PBKS RR GT LSG DC', 'B', SA, 'Hit 101 off 38 balls to win a chase, in 2013'],
    ['Kagiso Rabada', 'DC PBKS GT', 'F', SA, 'Won the Purple Cap in 2020 and 2026'],
    ['Jacques Kallis', 'RCB KKR', 'A', SA, 'Scored 69 in the 2012 final'],
    ['Imran Tahir', 'DC RPS CSK', 'S', SA, 'Won the Purple Cap in 2019, with 26 wickets'],
    ['Heinrich Klaasen', 'RR RCB SRH', 'W', SA, 'Hit a hundred off 37 balls against Kolkata, in 2025'],
    ['Morne Morkel', 'RR DC KKR', 'F', SA, 'Won the Purple Cap in 2012, with 25 wickets'],
    ['Chris Morris', 'CSK RR DC RCB RR', 'A', SA, 'Bought for 16.25 crore rupees in 2021, a record then'],
    ['Jos Buttler', 'MI RR GT', 'W', EN, 'Hit four hundreds in one season, in 2022'],
    ['Jofra Archer', 'RR MI RR', 'F', EN, 'Named most valuable player in 2020'],
    ['Ben Stokes', 'RPS RR CSK', 'A', EN, 'Named most valuable player in 2017'],
    ['Sam Curran', 'PBKS CSK PBKS CSK', 'A', EN, 'Took a hat-trick against Delhi, in 2019'],
    ['Jonny Bairstow', 'SRH PBKS MI', 'W', EN, 'Hit 108 not out to help chase down 262, in 2024'],
    ['Brendon McCullum', 'KKR KTK KKR CSK GL RCB', 'W', NZ, 'Hit 158 not out in the first IPL match ever'],
    ['Kane Williamson', 'SRH GT', 'B', NZ, 'Won the Orange Cap in 2018, with 735 runs'],
    ['Trent Boult', 'SRH KKR DC MI RR MI', 'F', NZ, 'Player of the match in the 2020 final'],
    ['Devon Conway', 'CSK', 'B', NZ, 'Player of the match in the 2023 final'],
    ['Lasith Malinga', 'MI', 'F', SL, 'Won the 2019 final with a wicket off the very last ball'],
    ['Muttiah Muralitharan', 'CSK KTK RCB', 'S', SL, 'Took 800 wickets in Test cricket'],
    ['Sanath Jayasuriya', 'MI', 'A', SL, 'Hit the most sixes of the first season, 31 in 2008'],
    ['Rashid Khan', 'SRH GT', 'S', 'Afghanistan', 'Took a hat-trick as stand-in captain, in 2023'],
    ['Sohail Tanvir', 'RR', 'F', 'Pakistan', 'Took six wickets for 14 runs, in 2008']
  ];
  const ALL = ROWS.map(([name,teams,role,from,fame]) => ({name, teams:teams.split(' '), role, from, fame}));

  const find = name => ALL.find(x=>x.name===name);
  const what = x => ROLES[x.role]+', '+x.from;                             // the second clue
  const path = x => x.teams.join(' ');
  const shared = (x,y) => x.teams.some(t=>y.teams.includes(t));
  const mix = a => { a=[...a]; for (let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };

  // Three wrong names. Easy: nobody who ever played for one of his teams. Tricky: only people who did, and if possible they do the same as he does.
  // Never someone with exactly the same teams, because the first clue would be true for both.
  const pool = (c, level) => ALL.filter(x=>x!==c && path(x)!==path(c) && shared(x,c)===(level==='tricky'));
  function wrong(c, level){
    const L=mix(pool(c,level)); if (level==='tricky') L.sort((x,y)=>(y.role===c.role)-(x.role===c.role));
    return L.slice(0,3).map(x=>x.name);
  }
  // One more player, of a kind the game hasn't used much. It's one this device hasn't had if there is any. After that it's one of the half
  // it had longest ago: not simply the oldest, or old games would come back just as they were.
  // seen: the names it has had, oldest first. a is the place of the right answer in opts, by the toss of a die.
  // has: the names of those who have a photo. photo: this one is asked with his photo (p:1), so it has to be one of them. In words, those
  // without a photo come first, so that the photos last. Where only a few have none, they are spread out, or every first game would ask for the same few.
  function pick(used, level, seen, has=[], photo=false){
    const left = ALL.filter(x=>!used.some(q=>q.c===x.name)), own = x=>has.includes(x.name), news = L=>L.filter(x=>!seen.includes(x.name));
    photo = photo && left.some(own);
    const plain = left.filter(x=>!own(x)), few = news(plain).length, all = photo ? left.filter(own) : few && Math.random() < few/(news(left).length-few) ? plain : left, fresh = news(all);
    const from = fresh.length ? fresh : all.sort((p,q)=>seen.indexOf(p.name)-seen.indexOf(q.name)).slice(0,Math.ceil(all.length/2));
    const c = from.map(x=>({x, same:used.filter(q=>find(q.c).role===x.role).length/ALL.filter(y=>y.role===x.role).length, luck:Math.random()})).sort((p,q)=>p.same-q.same || p.luck-q.luck)[0].x;
    const opts=wrong(c,level), a=Math.floor(Math.random()*4); opts.splice(a,0,c.name);
    return {c:c.name, opts, a, ...(photo?{p:1}:{})};
  }
  // kind: 'clues' asks in words, 'photos' with photos, and 'both' takes turns
  const make = (n, level, seen=[], kind='clues', has=[]) => { const out=[], odd=Math.random()<.5;
    while (out.length<n) out.push(pick(out,level,seen,kind==='clues'?[]:has,kind==='photos' || (kind==='both' && out.length%2===+odd)));
    return out; };
  const swap = (used, level, seen=[], has=[], photo=false) => pick(used,level,seen,has,photo);           // for when a player has already been on screen. It's asked the same way
  return {UPTO, TEAMS, ROLES, ALL, find, what, pool, make, swap};
})();
if (typeof module!=='undefined') module.exports=CRICKETERS;
