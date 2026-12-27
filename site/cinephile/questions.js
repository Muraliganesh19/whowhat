// The questions for Cinephile, genre by genre, and how a game picks from them. The page loads this as a plain script, and the tests load it in Node.
//
// To add a question, add a line to a genre. A genre has:
//   films   every movie or show with the year it came out. Two with the same name have the year in it: 'Superman (1978)'
//   movies  emoji, plot (3 words) or place ('Place, year'):  the clue, the right movie, 3 wrong ones
//   stars   star:   the name, 4 clues from hard to easy, 5 wrong names. The initials are the 5th clue, and the game makes that one
//   lines   which:  a line, the movie, who says it,  3 wrong movies, 3 wrong people
//           said:   a line, who says it, the movie,  3 wrong people, 3 wrong movies
//           ends:   how it starts, how it ends, who says it, the movie,  3 wrong endings, 3 wrong movies
//           The last 3 are the wrong choices for the bonus pick. Without them, there is no bonus
// To add a genre, write its questions, and add it to GENRES at the bottom. npm test checks that everything is there.
const CINE = (() => {
  const emoji = (clue,film,...o) => ({kind:'emoji', clue, film, o}), plot = (clue,film,...o) => ({kind:'plot', clue, film, o}), place = (clue,film,...o) => ({kind:'place', clue, film, o});
  const star = (name,clues,o) => ({kind:'star', name, clues, o});
  const which = (clue,film,who,o,b) => ({kind:'which', clue, film, who, o, b}), said = (clue,who,film,o,b) => ({kind:'said', clue, who, film, o, b}), ends = (clue,end,who,film,o,b) => ({kind:'ends', clue, end, who, film, o, b});

  const MARVEL = {
    films: {'Blade':1998, 'X-Men':2000, 'Spider-Man':2002, 'Fantastic Four':2005, 'Iron Man':2008, 'The Incredible Hulk':2008, 'Iron Man 2':2010, 'Thor':2011, 'Captain America: The First Avenger':2011, 'The Avengers':2012, 'The Amazing Spider-Man':2012,
      'Iron Man 3':2013, 'Thor: The Dark World':2013, 'Captain America: The Winter Soldier':2014, 'X-Men: Days of Future Past':2014, 'Guardians of the Galaxy':2014, 'Avengers: Age of Ultron':2015, 'Ant-Man':2015, 'Deadpool':2016, 'Captain America: Civil War':2016, 'Doctor Strange':2016,
      'Logan':2017, 'Guardians of the Galaxy Vol. 2':2017, 'Spider-Man: Homecoming':2017, 'Thor: Ragnarok':2017, 'Black Panther':2018, 'Avengers: Infinity War':2018, 'Venom':2018, 'Captain Marvel':2019, 'Avengers: Endgame':2019, 'Spider-Man: Far From Home':2019,
      'Black Widow':2021, 'Shang-Chi and the Legend of the Ten Rings':2021, 'Eternals':2021, 'Spider-Man: No Way Home':2021, 'Doctor Strange in the Multiverse of Madness':2022, 'Thor: Love and Thunder':2022, 'Black Panther: Wakanda Forever':2022,
      'Guardians of the Galaxy Vol. 3':2023, 'The Marvels':2023, 'Deadpool & Wolverine':2024, 'WandaVision':'2021 series', 'Loki':'2021 series'},
    movies: [
      emoji('🔨 ⚡ 👑', 'Thor', 'Black Panther', 'Eternals', 'Captain Marvel'),
      emoji('🦝 🌳 🎧 🚀', 'Guardians of the Galaxy', 'Eternals', 'Thor: Ragnarok', 'Captain Marvel'),
      emoji('🐜 🧪 🔓', 'Ant-Man', 'Spider-Man: Homecoming', 'The Incredible Hulk', 'Black Widow'),
      emoji('⏳ 🔙 🧤 🐀', 'Avengers: Endgame', 'The Avengers', 'Doctor Strange', 'Captain Marvel'),
      emoji('🕷️ 🧳 🛶 💂', 'Spider-Man: Far From Home', 'Spider-Man: Homecoming', 'Spider-Man: No Way Home', 'The Amazing Spider-Man'),
      emoji('🚌 🔟 ⭕ 🐉', 'Shang-Chi and the Legend of the Ten Rings', 'Eternals', 'Doctor Strange', 'Black Panther: Wakanda Forever'),
      emoji('🗡️ 🗡️ 🌮 🦄', 'Deadpool', 'Venom', 'Logan', 'Ant-Man'),
      emoji('🐱 👽 ✈️ 👊', 'Captain Marvel', 'Black Widow', 'Guardians of the Galaxy Vol. 2', 'Eternals'),
      plot('Genius escapes cave', 'Iron Man', 'The Incredible Hulk', 'Doctor Strange', 'Ant-Man'),
      plot('Wakanda crowns king', 'Black Panther', 'Captain America: Civil War', 'Avengers: Infinity War', 'Thor'),
      plot('Gladiator versus Hulk', 'Thor: Ragnarok', 'The Incredible Hulk', 'Avengers: Age of Ultron', 'Thor: The Dark World'),
      plot('Three Spider-Men unite', 'Spider-Man: No Way Home', 'Spider-Man: Homecoming', 'Spider-Man: Far From Home', 'The Amazing Spider-Man'),
      plot('Titan gathers stones', 'Avengers: Infinity War', 'Avengers: Age of Ultron', 'Guardians of the Galaxy', 'Captain Marvel'),
      plot('Old Wolverine’s goodbye', 'Logan', 'X-Men', 'Deadpool & Wolverine', 'X-Men: Days of Future Past'),
      plot('Heroes pick sides', 'Captain America: Civil War', 'The Avengers', 'Avengers: Age of Ultron', 'Captain America: The Winter Soldier'),
      plot('Scrawny recruit transforms', 'Captain America: The First Avenger', 'The Incredible Hulk', 'Thor', 'Captain America: The Winter Soldier'),
      place('New York City, 2012', 'The Avengers', 'Iron Man 2', 'Thor', 'Captain America: The First Avenger'),
      place('Sokovia, 2015', 'Avengers: Age of Ultron', 'Captain America: Civil War', 'Captain America: The Winter Soldier', 'Ant-Man'),
      place('Kamar-Taj, 2016', 'Doctor Strange', 'Captain America: Civil War', 'Black Panther', 'Shang-Chi and the Legend of the Ten Rings'),
      place('Budapest, 2021', 'Black Widow', 'Eternals', 'Shang-Chi and the Legend of the Ten Rings', 'Captain Marvel'),
      place('Liberty Island, 2000', 'X-Men', 'Blade', 'Spider-Man', 'Fantastic Four'),
      place('Queens, 2002', 'Spider-Man', 'X-Men', 'Blade', 'Fantastic Four')
    ],
    stars: [
      star('Robert Downey Jr.', ['Charlie Chaplin in Chaplin (1992)', 'Sherlock Holmes, with Jude Law as Watson', 'Won an Oscar for Oppenheimer', 'Tony Stark'], ['Chris Evans', 'Mark Ruffalo', 'Benedict Cumberbatch', 'Jeremy Renner', 'Don Cheadle']),
      star('Chris Evans', ['A high school star in Not Another Teen Movie (2001)', 'The Human Torch in Fantastic Four (2005)', 'The one in the white sweater in Knives Out', 'Steve Rogers'], ['Chris Hemsworth', 'Chris Pratt', 'Sebastian Stan', 'Paul Rudd', 'Anthony Mackie']),
      star('Scarlett Johansson', ['A teenager in The Horse Whisperer (1998)', 'Lost in Translation, with Bill Murray', 'The voice of the computer in Her', 'Natasha Romanoff'], ['Elizabeth Olsen', 'Brie Larson', 'Zoe Saldaña', 'Cobie Smulders', 'Gwyneth Paltrow']),
      star('Chris Hemsworth', ['The Australian soap Home and Away', 'Racing driver James Hunt in Rush (2013)', 'His brothers Luke and Liam are actors too', 'Thor'], ['Chris Evans', 'Chris Pratt', 'Tom Hiddleston', 'Idris Elba', 'Karl Urban']),
      star('Tom Holland', ['Billy Elliot, on stage in London', 'A boy caught in a tsunami in The Impossible (2012)', 'Danced to Umbrella in the rain on Lip Sync Battle', 'Peter Parker, from 2016 on'], ['Andrew Garfield', 'Tobey Maguire', 'Barry Keoghan', 'Jacob Batalon', 'Simu Liu']),
      star('Benedict Cumberbatch', ['Stephen Hawking in a BBC film (2004)', 'Alan Turing in The Imitation Game', 'The voice of the dragon in The Hobbit films', 'Stephen Strange'], ['Tom Hiddleston', 'Martin Freeman', 'Robert Downey Jr.', 'Mads Mikkelsen', 'Chiwetel Ejiofor']),
      star('Chadwick Boseman', ['Baseball star Jackie Robinson in 42 (2013)', 'Singer James Brown in Get on Up', 'Oscar-nominated for Ma Rainey’s Black Bottom', 'T’Challa'], ['Michael B. Jordan', 'Anthony Mackie', 'Daniel Kaluuya', 'Don Cheadle', 'Winston Duke']),
      star('Ryan Reynolds', ['The sitcom Two Guys and a Girl', 'The Proposal, with Sandra Bullock', 'Co-owns the Welsh football club Wrexham', 'Wade Wilson'], ['Hugh Jackman', 'Chris Pratt', 'Paul Rudd', 'Josh Brolin', 'T. J. Miller']),
      star('Hugh Jackman', ['The musical Oklahoma! on the London stage', 'P. T. Barnum in The Greatest Showman', 'An Australian who has hosted the Oscars', 'Wolverine'], ['Ryan Reynolds', 'Liev Schreiber', 'Patrick Stewart', 'Ian McKellen', 'James Marsden']),
      star('Samuel L. Jackson', ['Holds up a burger restaurant in Coming to America (1988)', 'Jules in Pulp Fiction', 'Carries a purple lightsaber in Star Wars', 'Nick Fury'], ['Don Cheadle', 'Laurence Fishburne', 'Idris Elba', 'Djimon Hounsou', 'Forest Whitaker']),
      star('Tom Hiddleston', ['F. Scott Fitzgerald in Midnight in Paris (2011)', 'The Night Manager on TV', 'Tried out for Thor, and got another part', 'Loki'], ['Chris Hemsworth', 'Benedict Cumberbatch', 'Jeff Goldblum', 'Paul Bettany', 'Oscar Isaac']),
      star('Zoe Saldaña', ['A ballet student in Center Stage (2000)', 'Uhura in Star Trek (2009)', 'Won an Oscar for Emilia Pérez', 'Gamora'], ['Karen Gillan', 'Pom Klementieff', 'Tessa Thompson', 'Letitia Wright', 'Danai Gurira']),
      star('Elizabeth Olsen', ['The lead in Martha Marcy May Marlene (2011)', 'Wind River, with Jeremy Renner', 'Her twin sisters were child stars in Full House', 'Wanda Maximoff'], ['Scarlett Johansson', 'Kathryn Hahn', 'Emily VanCamp', 'Evangeline Lilly', 'Hayley Atwell']),
      star('Chris Pratt', ['Bright in the TV drama Everwood', 'Andy in Parks and Recreation', 'The voice of Emmet in The Lego Movie', 'Peter Quill'], ['Chris Evans', 'Chris Hemsworth', 'Dave Bautista', 'Paul Rudd', 'Will Poulter']),
      star('Paul Rudd', ['Josh in Clueless (1995)', 'Marries Phoebe in Friends', 'Sexiest Man Alive in 2021, at 52', 'Scott Lang'], ['Chris Pratt', 'Jeremy Renner', 'Michael Peña', 'Evan Peters', 'Clark Gregg']),
      star('Brie Larson', ['A rock star ex-girlfriend in Scott Pilgrim vs. the World (2010)', 'A photographer in Kong: Skull Island', 'Won an Oscar for Room', 'Carol Danvers'], ['Elizabeth Olsen', 'Scarlett Johansson', 'Gemma Chan', 'Evangeline Lilly', 'Teyonah Parris']),
      star('Mark Ruffalo', ['You Can Count on Me (2000), with Laura Linney', '13 Going on 30, with Jennifer Garner', 'A reporter in the Oscar winner Spotlight', 'Bruce Banner, from 2012 on'], ['Edward Norton', 'Eric Bana', 'Jeremy Renner', 'Paul Rudd', 'Clark Gregg']),
      star('Tobey Maguire', ['A teenager in the black-and-white world of Pleasantville (1998)', 'A jockey in Seabiscuit', 'Nick in The Great Gatsby, next to Leonardo DiCaprio', 'Peter Parker, from 2002 on'], ['Tom Holland', 'Andrew Garfield', 'James Franco', 'Topher Grace', 'Willem Dafoe'])
    ],
    lines: [
      said('Dormammu, I’ve come to bargain.', 'Stephen Strange', 'Doctor Strange', ['Wong', 'Baron Mordo', 'The Ancient One'], ['Doctor Strange in the Multiverse of Madness', 'Avengers: Infinity War', 'Thor: Ragnarok']),
      said('He’s a friend from work!', 'Thor', 'Thor: Ragnarok', ['Loki', 'Bruce Banner', 'Valkyrie'], ['The Avengers', 'Avengers: Age of Ultron', 'Thor: Love and Thunder']),
      which('We are Groot.', 'Guardians of the Galaxy', 'Groot', ['Guardians of the Galaxy Vol. 2', 'Avengers: Infinity War', 'Avengers: Endgame']),
      which('I am inevitable.', 'Avengers: Endgame', 'Thanos', ['Avengers: Infinity War', 'Guardians of the Galaxy', 'Avengers: Age of Ultron'], ['Ultron', 'Loki', 'Ronan']),
      which('I love you 3000.', 'Avengers: Endgame', 'Morgan Stark', ['Avengers: Infinity War', 'Spider-Man: Homecoming', 'Iron Man 3'], ['Pepper Potts', 'Peter Parker', 'Cassie Lang']),
      which('On your left.', 'Captain America: The Winter Soldier', 'Steve Rogers', ['The Avengers', 'Captain America: Civil War', 'Avengers: Age of Ultron'], ['Natasha Romanoff', 'Nick Fury', 'Bucky Barnes']),
      which('Maximum effort!', 'Deadpool', 'Wade Wilson', ['Logan', 'Venom', 'Ant-Man'], ['Colossus', 'Cable', 'Weasel']),
      which('Bring me Thanos!', 'Avengers: Infinity War', 'Thor', ['Avengers: Endgame', 'Thor: Ragnarok', 'Guardians of the Galaxy'], ['Gamora', 'Drax', 'Tony Stark']),
      which('This drink, I like it… Another!', 'Thor', 'Thor', ['Thor: The Dark World', 'The Avengers', 'Thor: Ragnarok']),
      which('Baskin-Robbins always finds out.', 'Ant-Man', 'Dale, the store manager', ['Deadpool', 'Spider-Man: Homecoming', 'Iron Man 3'], ['Hank Pym', 'Hope van Dyne', 'Darren Cross']),
      ends('There are no strings…', '…on me.', 'Ultron', 'Avengers: Age of Ultron', ['…attached.', '…between us.', '…left to pull.'], ['Avengers: Infinity War', 'Captain America: Civil War', 'Iron Man 3']),
      said('I’m Mary Poppins, y’all!', 'Yondu', 'Guardians of the Galaxy Vol. 2', ['Star-Lord', 'Rocket', 'Drax'], ['Guardians of the Galaxy', 'Avengers: Infinity War', 'Guardians of the Galaxy Vol. 3']),
      said('I have nothing to prove to you.', 'Carol Danvers (Captain Marvel)', 'Captain Marvel', ['Natasha Romanoff (Black Widow)', 'Wanda Maximoff (Scarlet Witch)', 'Hope van Dyne (The Wasp)'], ['Avengers: Endgame', 'The Marvels', 'Black Widow']),
      said('Avengers… assemble.', 'Steve Rogers (Captain America)', 'Avengers: Endgame', ['Tony Stark (Iron Man)', 'Clint Barton (Hawkeye)', 'Nick Fury (S.H.I.E.L.D.)'], ['The Avengers', 'Avengers: Age of Ultron', 'Avengers: Infinity War']),
      ends('What is grief…', '…if not love persevering?', 'Vision', 'WandaVision', ['…when no one is watching?', '…but an empty chair?', '…if you can turn back time?'], ['Avengers: Infinity War', 'Loki', 'Captain America: Civil War']),
      said('I can do this all day.', 'Steve Rogers', 'Captain America: The First Avenger', ['Tony Stark', 'Thor', 'Bucky Barnes'], ['Captain America: The Winter Soldier', 'Avengers: Age of Ultron', 'The Avengers']),
      said('Puny god.', 'The Hulk', 'The Avengers', ['Thor', 'Tony Stark', 'Nick Fury'], ['Thor: Ragnarok', 'Avengers: Age of Ultron', 'Avengers: Infinity War']),
      said('We have a Hulk.', 'Tony Stark', 'The Avengers', ['Steve Rogers', 'Nick Fury', 'Thor'], ['Avengers: Age of Ultron', 'Iron Man 3', 'Thor: Ragnarok']),
      said('I understood that reference.', 'Steve Rogers', 'The Avengers', ['Thor', 'Bruce Banner', 'Clint Barton'], ['Captain America: Civil War', 'Captain America: The Winter Soldier', 'Avengers: Age of Ultron']),
      said('Mr. Stark, I don’t feel so good.', 'Peter Parker', 'Avengers: Infinity War', ['Bruce Banner', 'Scott Lang', 'Stephen Strange'], ['Avengers: Endgame', 'Spider-Man: Homecoming', 'Captain America: Civil War']),
      said('You should have gone for the head.', 'Thanos', 'Avengers: Infinity War', ['Loki', 'Hela', 'Ultron'], ['Avengers: Endgame', 'Thor: Ragnarok', 'Avengers: Age of Ultron']),
      ends('That’s my secret, Captain…', 'I’m always angry.', 'Bruce Banner', 'The Avengers', ['I never calm down.', 'I let him out.', 'I can’t be killed.'], ['Avengers: Age of Ultron', 'Thor: Ragnarok', 'Captain America: Civil War']),
      ends('Dread it. Run from it…', 'Destiny arrives all the same.', 'Thanos', 'Avengers: Infinity War', ['The end is always near.', 'I am still inevitable.', 'Death finds you anyway.'], ['Avengers: Endgame', 'Avengers: Age of Ultron', 'Guardians of the Galaxy']),
      ends('Genius, billionaire…', '…playboy, philanthropist.', 'Tony Stark', 'The Avengers', ['…inventor, superhero.', '…showman, futurist.', '…pilot, peacemaker.'], ['Iron Man', 'Iron Man 2', 'Iron Man 3']),
      ends('With great power…', '…comes great responsibility.', 'Uncle Ben', 'Spider-Man', ['…comes a great price.', '…comes great danger.', '…come great enemies.'], ['Spider-Man: Homecoming', 'Spider-Man: Far From Home', 'The Amazing Spider-Man']),
      ends('The truth is…', '…I am Iron Man.', 'Tony Stark', 'Iron Man', ['…I was never there.', '…it was only a drill.', '…I just got lucky.'], ['The Avengers', 'Avengers: Age of Ultron', 'Iron Man 3']),
      ends('He may have been your father, boy…', '…but he wasn’t your daddy.', 'Yondu', 'Guardians of the Galaxy Vol. 2', ['…but I’m your captain.', '…but you’re a Ravager.', '…but he never loved you.'], ['Guardians of the Galaxy', 'Guardians of the Galaxy Vol. 3', 'Avengers: Infinity War']),
      ends('He’s my friend.', 'So was I.', 'Steve Rogers and Tony Stark', 'Captain America: Civil War', ['I know he is.', 'Not today.', 'He was never yours.'], ['Captain America: The Winter Soldier', 'Avengers: Age of Ultron', 'Avengers: Endgame']),
      ends('One more word and I will feed you to my children!', 'I’m kidding. We are vegetarians.', 'M’Baku', 'Black Panther', ['They have not eaten all day.', 'And I have many children.', 'Now get off my mountain.'], ['Black Panther: Wakanda Forever', 'Avengers: Infinity War', 'Captain America: Civil War']),
      ends('If you’re nothing without this suit…', '…then you shouldn’t have it.', 'Tony Stark', 'Spider-Man: Homecoming', ['…then go back to school.', '…then I picked the wrong kid.', '…then learn to sew.'], ['Captain America: Civil War', 'Spider-Man: Far From Home', 'Iron Man 3']),
      ends('We create our own…', '…demons.', 'Tony Stark', 'Iron Man 3', ['…heroes.', '…luck.', '…armor.'], ['Iron Man', 'Iron Man 2', 'Avengers: Age of Ultron'])
    ]
  };

  const DC = {
    films: {'Superman (1978)':1978, 'Superman II':1980, 'Batman':1989, 'Batman Returns':1992, 'Batman Forever':1995, 'Batman & Robin':1997, 'Catwoman':2004, 'Batman Begins':2005, 'Superman Returns':2006, 'The Dark Knight':2008, 'Green Lantern':2011, 'The Dark Knight Rises':2012, 'Man of Steel':2013,
      'Batman v Superman: Dawn of Justice':2016, 'Suicide Squad':2016, 'The Lego Batman Movie':2017, 'Wonder Woman':2017, 'Justice League':2017, 'Aquaman':2018, 'Shazam!':2019, 'Joker':2019, 'Birds of Prey':2020, 'Wonder Woman 1984':2020, 'The Suicide Squad':2021, 'The Batman':2022, 'DC League of Super-Pets':2022, 'Black Adam':2022,
      'The Flash':2023, 'Blue Beetle':2023, 'Aquaman and the Lost Kingdom':2023, 'Superman (2025)':2025},
    movies: [
      emoji('🦇 🃏 🏥 💥', 'The Dark Knight', 'Batman Begins', 'Batman Returns', 'The Dark Knight Rises'),
      emoji('🔱 🌊 🐟 👑', 'Aquaman', 'Wonder Woman', 'Black Adam', 'Shazam!'),
      emoji('🦇 🐧 🐱 🎄', 'Batman Returns', 'Batman', 'Batman Forever', 'Batman & Robin'),
      emoji('🤡 🎤 🕺 📺', 'Joker', 'The Dark Knight', 'Suicide Squad', 'Birds of Prey'),
      emoji('👦 ⚡ 🧙 💪', 'Shazam!', 'The Flash', 'Blue Beetle', 'Aquaman'),
      emoji('💔 🔨 🥪 💎', 'Birds of Prey', 'Suicide Squad', 'Joker', 'Catwoman'),
      emoji('🧱 🦇 🦞 😂', 'The Lego Batman Movie', 'Batman Forever', 'DC League of Super-Pets', 'Justice League'),
      emoji('🏃 ⚡ ⏪ 🦇', 'The Flash', 'Shazam!', 'Green Lantern', 'Blue Beetle'),
      plot('Amazon joins war', 'Wonder Woman', 'Wonder Woman 1984', 'Aquaman', 'Justice League'),
      plot('Billionaire becomes bat', 'Batman Begins', 'Batman', 'The Batman', 'The Dark Knight Rises'),
      plot('Convicts fight starfish', 'The Suicide Squad', 'Suicide Squad', 'Justice League', 'Birds of Prey'),
      plot('Bane breaks Batman', 'The Dark Knight Rises', 'Batman Forever', 'Batman v Superman: Dawn of Justice', 'The Dark Knight'),
      plot('Riddler haunts Gotham', 'The Batman', 'Batman Begins', 'Batman & Robin', 'The Dark Knight'),
      plot('Ring picks pilot', 'Green Lantern', 'Man of Steel', 'Shazam!', 'Blue Beetle'),
      plot('Scarab picks graduate', 'Blue Beetle', 'Shazam!', 'Black Adam', 'The Flash'),
      plot('“Martha” stops fight', 'Batman v Superman: Dawn of Justice', 'Justice League', 'Man of Steel', 'The Dark Knight Rises'),
      plot('Steppenwolf seeks boxes', 'Justice League', 'Suicide Squad', 'Batman v Superman: Dawn of Justice', 'Aquaman'),
      place('Smallville, 1978', 'Superman (1978)', 'Batman', 'Superman II', 'Superman Returns'),
      place('Gotham City, 1989', 'Batman', 'Batman Returns', 'Batman Forever', 'Batman Begins'),
      place('Smallville, 2013', 'Man of Steel', 'Superman Returns', 'Batman v Superman: Dawn of Justice', 'Justice League'),
      place('Kahndaq, 2022', 'Black Adam', 'The Batman', 'Wonder Woman 1984', 'Shazam!'),
      place('Metropolis, 2025', 'Superman (2025)', 'Man of Steel', 'Superman Returns', 'Justice League')
    ],
    stars: [
      star('Christian Bale', ['The boy in Empire of the Sun (1987)', 'Patrick Bateman in American Psycho', 'Won an Oscar for The Fighter', 'Bruce Wayne in Batman Begins'], ['Ben Affleck', 'Michael Keaton', 'Robert Pattinson', 'George Clooney', 'Val Kilmer']),
      star('Heath Ledger', ['10 Things I Hate About You (1999)', 'A squire who jousts in A Knight’s Tale', 'Oscar-nominated for Brokeback Mountain', 'The Joker in The Dark Knight'], ['Joaquin Phoenix', 'Jack Nicholson', 'Jared Leto', 'Barry Keoghan', 'Christian Bale']),
      star('Gal Gadot', ['Gisele in the Fast & Furious films', 'The Evil Queen in Snow White (2025)', 'Was Miss Israel in 2004', 'Diana Prince'], ['Connie Nielsen', 'Robin Wright', 'Kristen Wiig', 'Amy Adams', 'Margot Robbie']),
      star('Jason Momoa', ['Baywatch, in the Hawaii seasons', 'Khal Drogo in Game of Thrones', 'Was born in Honolulu', 'Arthur Curry'], ['Dwayne Johnson', 'Henry Cavill', 'Patrick Wilson', 'Ray Fisher', 'Temuera Morrison']),
      star('Henry Cavill', ['The Count of Monte Cristo (2002)', 'Geralt in The Witcher', 'His mustache had to be erased by computer in one film', 'Clark Kent in Man of Steel'], ['Christopher Reeve', 'Brandon Routh', 'David Corenswet', 'Tom Welling', 'Ben Affleck']),
      star('Margot Robbie', ['The Australian soap Neighbours', 'The Wolf of Wall Street, with Leonardo DiCaprio', 'Starred in Barbie, and produced it', 'Harley Quinn'], ['Cara Delevingne', 'Mary Elizabeth Winstead', 'Anne Hathaway', 'Zoë Kravitz', 'Viola Davis']),
      star('Robert Pattinson', ['Cedric in Harry Potter and the Goblet of Fire', 'A lighthouse keeper, with Willem Dafoe', 'Got famous as a vampire who sparkles', 'Bruce Wayne in The Batman'], ['Christian Bale', 'Ben Affleck', 'Michael Keaton', 'Paul Dano', 'Barry Keoghan']),
      star('Joaquin Phoenix', ['Parenthood (1989), under the first name Leaf', 'Johnny Cash in Walk the Line', 'His brother River was a film star too', 'Arthur Fleck'], ['Heath Ledger', 'Jared Leto', 'Jack Nicholson', 'Barry Keoghan', 'Robert De Niro']),
      star('Michael Keaton', ['Mr. Mom (1983)', 'The title role in Beetlejuice', 'Oscar-nominated for Birdman', 'Bruce Wayne in Batman (1989)'], ['Val Kilmer', 'George Clooney', 'Christian Bale', 'Ben Affleck', 'Adam West']),
      star('Dwayne Johnson', ['The Scorpion King in The Mummy Returns (2001)', 'The voice of Maui in Moana', 'Was a wrestling star before he made films', 'Black Adam'], ['Jason Momoa', 'Djimon Hounsou', 'Aldis Hodge', 'Pierce Brosnan', 'Idris Elba']),
      star('Jack Nicholson', ['Easy Rider (1969)', 'The writer in The Shining', 'Has won three Oscars', 'The Joker in Batman (1989)'], ['Heath Ledger', 'Jared Leto', 'Danny DeVito', 'Jim Carrey', 'Tommy Lee Jones']),
      star('Michelle Pfeiffer', ['Grease 2 (1982)', 'Elvira in Scarface', 'Sang on top of a piano in The Fabulous Baker Boys', 'Selina Kyle in Batman Returns'], ['Halle Berry', 'Anne Hathaway', 'Zoë Kravitz', 'Kim Basinger', 'Uma Thurman']),
      star('Anne Hathaway', ['The Princess Diaries (2001)', 'Andy in The Devil Wears Prada', 'Won an Oscar for Les Misérables', 'Selina Kyle in The Dark Knight Rises'], ['Halle Berry', 'Michelle Pfeiffer', 'Zoë Kravitz', 'Marion Cotillard', 'Maggie Gyllenhaal']),
      star('Viola Davis', ['Doubt (2008), with Meryl Streep', 'How to Get Away with Murder on TV', 'Has an Emmy, a Grammy, an Oscar and a Tony', 'Amanda Waller'], ['Halle Berry', 'Regina King', 'Octavia Spencer', 'Taraji P. Henson', 'Lupita Nyong’o']),
      star('Christopher Reeve', ['Somewhere in Time (1980)', 'Deathtrap, with Michael Caine', 'Was at Juilliard with Robin Williams', 'Clark Kent in Superman (1978)'], ['Henry Cavill', 'Brandon Routh', 'Tom Welling', 'Dean Cain', 'David Corenswet']),
      star('David Corenswet', ['The Politician, on Netflix (2019)', 'A storm chaser in Twisters', 'Studied acting at Juilliard', 'Clark Kent in Superman (2025)'], ['Henry Cavill', 'Tom Welling', 'Brandon Routh', 'Nicholas Hoult', 'Tyler Hoechlin']),
      star('Gary Oldman', ['Sid Vicious in Sid and Nancy (1986)', 'Sirius Black in the Harry Potter films', 'Won an Oscar as Winston Churchill', 'Jim Gordon in The Dark Knight'], ['Michael Caine', 'Morgan Freeman', 'Cillian Murphy', 'Liam Neeson', 'Tom Wilkinson']),
      star('Ben Affleck', ['School Ties (1992)', 'An oil driller in Armageddon', 'Directed Argo, which won Best Picture', 'Bruce Wayne in Batman v Superman'], ['Christian Bale', 'Val Kilmer', 'George Clooney', 'Michael Keaton', 'Henry Cavill']),
      star('Halle Berry', ['Boomerang (1992), with Eddie Murphy', 'Jinx in the Bond film Die Another Day', 'Won an Oscar for Monster’s Ball', 'The title role in Catwoman (2004)'], ['Anne Hathaway', 'Michelle Pfeiffer', 'Zoë Kravitz', 'Viola Davis', 'Kerry Washington'])
    ],
    lines: [
      which('And why do we fall, Bruce? So we can learn to pick ourselves up.', 'Batman Begins', 'Thomas Wayne', ['The Dark Knight', 'Batman', 'The Batman'], ['Lucius Fox', 'James Gordon', 'Ra’s al Ghul']),
      which('You ever dance with the devil in the pale moonlight?', 'Batman', 'The Joker', ['The Dark Knight', 'Batman Returns', 'Batman Forever'], ['Harvey Dent', 'Alfred', 'The Penguin']),
      which('It’s not an S. On my world it means hope.', 'Man of Steel', 'Clark Kent', ['Superman Returns', 'Justice League', 'Superman (2025)'], ['Jor-El', 'Lois Lane', 'General Zod']),
      said('I’m vengeance.', 'Batman', 'The Batman', ['James Gordon', 'The Penguin', 'Alfred'], ['Batman Begins', 'The Dark Knight', 'Justice League']),
      which('Permission to come aboard?', 'Aquaman', 'Arthur Curry', ['Justice League', 'Aquaman and the Lost Kingdom', 'The Suicide Squad'], ['Black Manta', 'King Orm', 'Mera']),
      ends('I kneel…', '…before no one.', 'Black Adam', 'Black Adam', ['…only to my king.', '…when the war is over.', '…to tie my boots.'], ['Shazam!', 'Man of Steel', 'Aquaman']),
      said('Some men just want to watch the world burn.', 'Alfred', 'The Dark Knight', ['Lucius Fox', 'James Gordon', 'The Joker'], ['The Dark Knight Rises', 'Batman Begins', 'The Batman']),
      said('Where does he get those wonderful toys?', 'The Joker', 'Batman', ['The Penguin', 'The Riddler', 'Two-Face'], ['Batman Returns', 'Batman Forever', 'The Dark Knight']),
      said('I’m willing to fight for those who cannot fight for themselves.', 'Diana Prince', 'Wonder Woman', ['Steve Trevor', 'Queen Hippolyta', 'Antiope'], ['Justice League', 'Wonder Woman 1984', 'Batman v Superman: Dawn of Justice']),
      said('I’m here to fight for truth, and justice, and the American way.', 'Superman', 'Superman (1978)', ['Jonathan Kent', 'Jor-El', 'Perry White'], ['Superman II', 'Superman Returns', 'Superman (2025)']),
      said('We’re bad guys. It’s what we do.', 'Harley Quinn', 'Suicide Squad', ['Deadshot', 'Captain Boomerang', 'Amanda Waller'], ['Birds of Prey', 'The Suicide Squad', 'Joker']),
      said('I’m a superhero!', 'Polka-Dot Man', 'The Suicide Squad', ['Bloodsport', 'King Shark', 'Ratcatcher 2'], ['Suicide Squad', 'Birds of Prey', 'Justice League']),
      ends('Why so…', '…serious?', 'The Joker', 'The Dark Knight', ['…quiet?', '…gloomy?', '…sad?'], ['Joker', 'Batman', 'Suicide Squad']),
      ends('You either die a hero…', '…or you live long enough to see yourself become the villain.', 'Harvey Dent', 'The Dark Knight', ['…or you spend your whole life running from one.', '…or you let somebody else die in your place.', '…or you find out that nobody was watching.'], ['Batman Begins', 'The Dark Knight Rises', 'Batman v Superman: Dawn of Justice']),
      ends('It’s not who I am underneath…', '…but what I do that defines me.', 'Batman', 'Batman Begins', ['…but the mask that you fear.', '…but who I could become.', '…but what I have lost.'], ['The Dark Knight', 'The Dark Knight Rises', 'The Batman']),
      ends('You merely adopted the dark…', '…I was born in it.', 'Bane', 'The Dark Knight Rises', ['…it was made for me.', '…I am the night.', '…it never wanted you.'], ['The Dark Knight', 'Batman Begins', 'Batman & Robin']),
      ends('What killed the dinosaurs?', 'The Ice Age!', 'Mr. Freeze', 'Batman & Robin', ['A comet!', 'I did!', 'Curiosity!'], ['Batman Forever', 'Batman Returns', 'Batman']),
      ends('Is she with you?', 'I thought she was with you.', 'Batman', 'Batman v Superman: Dawn of Justice', ['She’s with me now.', 'I never saw her before.', 'Nobody is with me.'], ['Justice League', 'Wonder Woman', 'Man of Steel']),
      ends('What are your superpowers again?', 'I’m rich.', 'Bruce Wayne', 'Justice League', ['I’m Batman.', 'I don’t sleep.', 'I have a butler.'], ['Batman v Superman: Dawn of Justice', 'The Batman', 'Suicide Squad']),
      ends('I used to think that my life was a tragedy…', '…but now I realize it’s a comedy.', 'Arthur Fleck', 'Joker', ['…but nobody else noticed.', '…until I learned to dance.', '…but it was only the start.'], ['The Dark Knight', 'Suicide Squad', 'Batman']),
      ends('You’ve got me?', 'Who’s got you?', 'Lois Lane', 'Superman (1978)', ['Don’t let go!', 'Put me down!', 'Prove it!'], ['Superman II', 'Superman Returns', 'Man of Steel']),
      ends('Come to me, son of Jor-El!', 'Kneel before Zod!', 'General Zod', 'Superman II', ['Face your destiny!', 'Give me the Earth!', 'Join us, or die!'], ['Superman (1978)', 'Man of Steel', 'Superman Returns']),
      ends('Mistletoe can be deadly if you eat it.', 'But a kiss can be even deadlier if you mean it.', 'Batman and Catwoman', 'Batman Returns', ['But it is no match for the Penguin.', 'But I have nine lives to spare.', 'But it looks so good over a fireplace.'], ['Batman', 'Batman Forever', 'Catwoman']),
      ends('I want a car. Chicks dig the car.', 'This is why Superman works alone.', 'Robin and Batman', 'Batman & Robin', ['You can have the bike.', 'Ask Alfred for the keys.', 'You are not old enough to drive.'], ['Batman', 'Batman Returns', 'Justice League']),
      ends('You trust everyone, and think everyone you’ve ever met is, like… beautiful.', 'Maybe that’s the real punk rock.', 'Lois Lane and Superman', 'Superman (2025)', ['You haven’t met my cousin.', 'I grew up on a farm.', 'Not everyone. There’s Luthor.'], ['Man of Steel', 'Superman Returns', 'Justice League'])
    ]
  };

  const BOLLYWOOD = {
    films: {'Mughal-e-Azam':1960, 'Aradhana':1969, 'Anand':1971, 'Amar Prem':1972, 'Bawarchi':1972, 'Sholay':1975, 'Deewaar':1975, 'Amar Akbar Anthony':1977, 'Don (1978)':1978, 'Shaan':1980, 'Mr. India':1987, 'Shahenshah':1988, 'Maine Pyar Kiya':1989, 'Agneepath':1990, 'Ghayal':1990,
      'Khiladi':1992, 'Baazigar':1993, 'Damini':1993, 'Darr':1993, 'Andaz Apna Apna':1994, 'Dilwale Dulhania Le Jayenge':1995, 'Rangeela':1995, 'Karan Arjun':1995, 'Border':1997, 'Dil To Pagal Hai':1997, 'Judwaa':1997, 'Kuch Kuch Hota Hai':1998, 'Satya':1998,
      'Mohabbatein':2000, 'Hera Pheri':2000, 'Kaho Naa... Pyaar Hai':2000, 'Lagaan':2001, 'Dil Chahta Hai':2001, 'Gadar: Ek Prem Katha':2001, 'Kabhi Khushi Kabhie Gham...':2001, 'Devdas':2002, 'Munna Bhai M.B.B.S.':2003, 'Koi... Mil Gaya':2003, 'Main Hoon Na':2004, 'Swades':2004,
      'Veer-Zaara':2004, 'Dhoom':2004, 'Lakshya':2004, 'Black':2005, 'Krrish':2006, 'Don (2006)':2006, 'Phir Hera Pheri':2006, 'Golmaal':2006, 'Chak De! India':2007, 'Jab We Met':2007, 'Om Shanti Om':2007, 'Taare Zameen Par':2007, 'Welcome':2007, 'Bhool Bhulaiyaa':2007,
      'Jodhaa Akbar':2008, 'Ghajini':2008, '3 Idiots':2009, 'Wanted':2009, 'Dabangg':2010, 'Band Baaja Baaraat':2010, 'Zindagi Na Milegi Dobara':2011, 'Singham':2011, 'Bodyguard':2011, 'Rockstar':2011, 'Don 2':2011, 'Barfi!':2012, 'English Vinglish':2012, 'Kahaani':2012, 'Ek Tha Tiger':2012, 'OMG - Oh My God!':2012,
      'Yeh Jawaani Hai Deewani':2013, 'Chennai Express':2013, 'Bhaag Milkha Bhaag':2013, 'PK':2014, 'Highway':2014, 'Mary Kom':2014, 'Piku':2015, 'Bajrangi Bhaijaan':2015, 'Drishyam':2015, 'Tamasha':2015, 'Bajirao Mastani':2015, 'Dil Dhadakne Do':2015, 'Sultan':2016, 'Dangal':2016, 'Ae Dil Hai Mushkil':2016,
      'Padmaavat':2018, 'Stree':2018, 'Andhadhun':2018, 'Raazi':2018, 'Sanju':2018, 'Uri: The Surgical Strike':2019, 'Gully Boy':2019, 'Chhichhore':2019, 'Super 30':2019, 'Shershaah':2021, 'Pathaan':2023, 'Jawan':2023, '12th Fail':2023},
    movies: [
      emoji('🏏 🌾 👑 🌧️', 'Lagaan', 'Chak De! India', 'Sultan', 'Swades'),
      emoji('🚂 🌻 👰 💛', 'Dilwale Dulhania Le Jayenge', 'Kuch Kuch Hota Hai', 'Dil To Pagal Hai', 'Maine Pyar Kiya'),
      emoji('🤼 👧 👧 🥇', 'Dangal', 'Sultan', 'Chak De! India', 'Bhaag Milkha Bhaag'),
      emoji('👽 📻 🙏 🌍', 'PK', 'Koi... Mil Gaya', 'OMG - Oh My God!', 'Krrish'),
      emoji('🏑 👩 👩 🏆', 'Chak De! India', 'Dangal', 'Lagaan', 'Bhaag Milkha Bhaag'),
      emoji('🎹 🕶️ 🐈 🐇', 'Andhadhun', 'Drishyam', 'Kahaani', 'Rockstar'),
      emoji('3️⃣ 🤪 🎓 🛵', '3 Idiots', 'Chhichhore', 'Dil Chahta Hai', 'Munna Bhai M.B.B.S.'),
      emoji('👻 🏰 💃 🔑', 'Bhool Bhulaiyaa', 'Stree', 'Mohabbatein', 'Padmaavat'),
      emoji('📚 ❌ 👮 💪', '12th Fail', '3 Idiots', 'Chhichhore', 'Super 30'),
      plot('Gangster studies medicine', 'Munna Bhai M.B.B.S.', 'Welcome', '3 Idiots', 'Satya'),
      plot('Memory lasts minutes', 'Ghajini', 'Kahaani', 'Don 2', 'Wanted'),
      plot('Taking Munni home', 'Bajrangi Bhaijaan', 'Ek Tha Tiger', 'Sultan', 'Veer-Zaara'),
      plot('Reborn actor’s revenge', 'Om Shanti Om', 'Main Hoon Na', 'Baazigar', 'Don (2006)'),
      plot('Dyslexic boy paints', 'Taare Zameen Par', 'Black', 'Barfi!', 'Koi... Mil Gaya'),
      plot('Invisible man’s watch', 'Mr. India', 'Krrish', 'Shaan', 'Don (1978)'),
      plot('Three friends, Spain', 'Zindagi Na Milegi Dobara', 'Dil Chahta Hai', 'Yeh Jawaani Hai Deewani', 'Dil Dhadakne Do'),
      plot('Wrong number, ransom', 'Hera Pheri', 'Andaz Apna Apna', 'Welcome', 'Phir Hera Pheri'),
      plot('Pregnant woman searches', 'Kahaani', 'Raazi', 'Andhadhun', 'Drishyam'),
      plot('Spy marries enemy', 'Raazi', 'Uri: The Surgical Strike', 'Kahaani', 'Shershaah'),
      place('Ramgarh, 1975', 'Sholay', 'Deewaar', 'Lagaan', 'Don (1978)'),
      place('Gurukul, 2000', 'Mohabbatein', 'Kuch Kuch Hota Hai', 'Hera Pheri', 'Taare Zameen Par'),
      place('Goa, 2001', 'Dil Chahta Hai', 'Kaho Naa... Pyaar Hai', 'Lagaan', 'Golmaal'),
      place('Darjeeling, 2012', 'Barfi!', 'Kahaani', 'English Vinglish', 'Highway'),
      place('Manali, 2013', 'Yeh Jawaani Hai Deewani', 'Tamasha', 'Highway', 'Chennai Express'),
      place('Corsica, 2015', 'Tamasha', 'Piku', 'Zindagi Na Milegi Dobara', 'Ae Dil Hai Mushkil'),
      place('Chittor, 2018', 'Padmaavat', 'Jodhaa Akbar', 'Bajirao Mastani', 'Mughal-e-Azam'),
      place('Dharavi, 2019', 'Gully Boy', 'Rockstar', 'Band Baaja Baaraat', 'Sanju')
    ],
    stars: [
      star('Shah Rukh Khan', ['Deewana (1992)', 'A NASA engineer in Swades', 'Co-owns the cricket team Kolkata Knight Riders', 'Raj in Dilwale Dulhania Le Jayenge'], ['Aamir Khan', 'Salman Khan', 'Akshay Kumar', 'Hrithik Roshan', 'Saif Ali Khan']),
      star('Salman Khan', ['Maine Pyar Kiya (1989)', 'Prem in Hum Aapke Hain Koun..!', 'Hosts Bigg Boss', 'Chulbul Pandey in Dabangg'], ['Akshay Kumar', 'Ajay Devgn', 'Suniel Shetty', 'Govinda', 'Aamir Khan']),
      star('Aamir Khan', ['Qayamat Se Qayamat Tak (1988)', 'DJ in Rang De Basanti', 'Directed Taare Zameen Par, and plays the teacher in it', 'Bhuvan in Lagaan'], ['Salman Khan', 'Shah Rukh Khan', 'Saif Ali Khan', 'R. Madhavan', 'Hrithik Roshan']),
      star('Amitabh Bachchan', ['Saat Hindustani (1969)', 'Paa, as a 12-year-old boy', 'Asks the questions on Kaun Banega Crorepati', 'Jai in Sholay'], ['Dharmendra', 'Rishi Kapoor', 'Vinod Khanna', 'Shatrughan Sinha', 'Rajesh Khanna']),
      star('Deepika Padukone', ['Om Shanti Om (2007)', 'Piku, with Amitabh Bachchan', 'Played badminton, like her champion father', 'Queen Padmavati in Padmaavat'], ['Priyanka Chopra', 'Katrina Kaif', 'Anushka Sharma', 'Alia Bhatt', 'Kareena Kapoor']),
      star('Priyanka Chopra', ['Mujhse Shaadi Karogi (2004)', 'A model in Fashion', 'Was Miss World in 2000', 'Kashibai in Bajirao Mastani'], ['Aishwarya Rai Bachchan', 'Deepika Padukone', 'Lara Dutta', 'Sushmita Sen', 'Katrina Kaif']),
      star('Alia Bhatt', ['Student of the Year (2012)', 'A kidnapped bride-to-be in Highway', 'Was in Hollywood’s Heart of Stone, with Gal Gadot', 'Gangubai in Gangubai Kathiawadi'], ['Shraddha Kapoor', 'Kiara Advani', 'Janhvi Kapoor', 'Parineeti Chopra', 'Kriti Sanon']),
      star('Ranbir Kapoor', ['Saawariya (2007)', 'Jordan in Rockstar', 'Played Sanjay Dutt in a film about his life', 'Bunny in Yeh Jawaani Hai Deewani'], ['Ranveer Singh', 'Shahid Kapoor', 'Varun Dhawan', 'Vicky Kaushal', 'Arjun Kapoor']),
      star('Ranveer Singh', ['Band Baaja Baaraat (2010)', 'Murad in Gully Boy', 'Played cricket captain Kapil Dev in 83', 'Alauddin Khilji in Padmaavat'], ['Ranbir Kapoor', 'Shahid Kapoor', 'Arjun Kapoor', 'Vicky Kaushal', 'Varun Dhawan']),
      star('Hrithik Roshan', ['Kaho Naa... Pyaar Hai (2000)', 'The thief in Dhoom 2', 'His father Rakesh directed many of his films', 'The superhero Krrish'], ['Tiger Shroff', 'Abhishek Bachchan', 'John Abraham', 'Shah Rukh Khan', 'Ranbir Kapoor']),
      star('Akshay Kumar', ['Khiladi (1992)', 'A businessman in Kuwait in Airlift', 'Learned martial arts in Bangkok, and worked there as a waiter', 'Raju in Hera Pheri'], ['Suniel Shetty', 'Paresh Rawal', 'Ajay Devgn', 'Salman Khan', 'Govinda']),
      star('Kajol', ['Baazigar (1993)', 'Fanaa, with Aamir Khan', 'Her mother Tanuja was a film star too', 'Simran in Dilwale Dulhania Le Jayenge'], ['Rani Mukerji', 'Madhuri Dixit', 'Juhi Chawla', 'Preity Zinta', 'Raveena Tandon']),
      star('Madhuri Dixit', ['Tezaab (1988)', 'Nisha in Hum Aapke Hain Koun..!', 'Known for her dancing, as in Dhak Dhak', 'Chandramukhi in Devdas (2002)'], ['Sridevi', 'Juhi Chawla', 'Aishwarya Rai Bachchan', 'Karisma Kapoor', 'Kajol']),
      star('Aishwarya Rai Bachchan', ['Iruvar (1997), a Tamil film', 'Jodhaa in Jodhaa Akbar', 'Was Miss World in 1994', 'Paro in Devdas (2002)'], ['Priyanka Chopra', 'Sushmita Sen', 'Madhuri Dixit', 'Preity Zinta', 'Rani Mukerji']),
      star('Kareena Kapoor', ['Refugee (2000)', 'Pia in 3 Idiots', 'Her older sister Karisma is a star too', 'Geet in Jab We Met'], ['Preity Zinta', 'Rani Mukerji', 'Vidya Balan', 'Priyanka Chopra', 'Anushka Sharma']),
      star('Irrfan Khan', ['A letter writer in Salaam Bombay! (1988)', 'The grown-up Pi in Life of Pi', 'Was also in Slumdog Millionaire and Jurassic World', 'The man who gets the wrong lunch in The Lunchbox'], ['Nawazuddin Siddiqui', 'Manoj Bajpayee', 'Anil Kapoor', 'Naseeruddin Shah', 'Pankaj Tripathi']),
      star('Vidya Balan', ['Parineeta (2005)', 'The mother in Paa', 'Won a National Award for The Dirty Picture', 'Searches for her husband in Kahaani'], ['Tabu', 'Rani Mukerji', 'Konkona Sen Sharma', 'Kangana Ranaut', 'Sonam Kapoor']),
      star('Sridevi', ['Himmatwala (1983)', 'The title role in Chandni', 'Came back after 15 years with English Vinglish', 'The reporter in Mr. India'], ['Madhuri Dixit', 'Jaya Prada', 'Hema Malini', 'Juhi Chawla', 'Rekha']),
      star('Ayushmann Khurrana', ['Vicky Donor (2012)', 'A man with a woman’s voice in Dream Girl', 'Won the TV show Roadies before he was an actor', 'The pianist in Andhadhun'], ['Rajkummar Rao', 'Vicky Kaushal', 'Varun Dhawan', 'Kartik Aaryan', 'Sidharth Malhotra']),
      star('Ajay Devgn', ['Phool Aur Kaante (1991), on two motorbikes at once', 'Vijay Salgaonkar in Drishyam', 'Directs films too, such as Runway 34', 'The policeman Singham'], ['Akshay Kumar', 'Suniel Shetty', 'Sanjay Dutt', 'Salman Khan', 'John Abraham'])
    ],
    lines: [
      which('Pushpa… I hate tears.', 'Amar Prem', 'Anand Babu', ['Anand', 'Bawarchi', 'Aradhana']),
      which('Aal izz well.', '3 Idiots', 'Rancho', ['PK', 'Munna Bhai M.B.B.S.', 'Taare Zameen Par'], ['Virus', 'Chatur', 'Suhas']),
      which('Tareekh pe tareekh, tareekh pe tareekh…', 'Damini', 'Govind, the lawyer', ['Ghayal', 'Border', 'Gadar: Ek Prem Katha'], ['Damini', 'Shekhar', 'Chaddha']),
      which('Mhari chhoriyan chhoron se kam hain ke?', 'Dangal', 'Mahavir Singh Phogat', ['Sultan', 'Chak De! India', 'Mary Kom'], ['Geeta', 'Omkar', 'The national coach']),
      which('Jaadu ki jhappi de daal, aur baat khatam.', 'Munna Bhai M.B.B.S.', 'Munna', ['Hera Pheri', 'Welcome', '3 Idiots']),
      which('Apna time aayega.', 'Gully Boy', 'Murad', ['Rockstar', '12th Fail', 'Rangeela'], ['MC Sher', 'Moeen', 'Safeena']),
      which('Thappad se darr nahin lagta, sahab. Pyaar se lagta hai.', 'Dabangg', 'Rajjo', ['Wanted', 'Bodyguard', 'Singham'], ['Chulbul Pandey', 'Makkhi', 'Chhedi Singh']),
      which('Main udna chahta hoon, daudna chahta hoon, girna bhi chahta hoon. Bas rukna nahin chahta.', 'Yeh Jawaani Hai Deewani', 'Bunny', ['Zindagi Na Milegi Dobara', 'Dil Chahta Hai', 'Rockstar'], ['Avi', 'Naina', 'Aditi']),
      said('Kitne aadmi the?', 'Gabbar Singh', 'Sholay', ['Mogambo', 'Shakaal', 'Thakur'], ['Deewaar', 'Shaan', 'Don (1978)']),
      said('Main apni favourite hoon!', 'Geet', 'Jab We Met', ['Poo', 'Naina', 'Simran'], ['Kabhi Khushi Kabhie Gham...', 'Yeh Jawaani Hai Deewani', 'Band Baaja Baaraat']),
      said('Ja Simran, ja. Jee le apni zindagi.', 'Simran’s father', 'Dilwale Dulhania Le Jayenge', ['Raj', 'Simran’s mother', 'Raj’s father'], ['Kabhi Khushi Kabhie Gham...', 'Kuch Kuch Hota Hai', 'Dil To Pagal Hai']),
      said('Utha le re baba, utha le! Mereko nahin re, in dono ko utha le.', 'Baburao', 'Hera Pheri', ['Raju', 'Shyam', 'Majnu Bhai'], ['Welcome', 'Andaz Apna Apna', 'Golmaal']),
      said('Sattar minute hain tumhare paas.', 'Kabir Khan', 'Chak De! India', ['Mahavir Singh Phogat', 'Bhuvan', 'Milkha Singh'], ['Lagaan', 'Dangal', 'Bhaag Milkha Bhaag']),
      ends('Ek chutki sindoor ki keemat…', '…tum kya jaano, Ramesh babu?', 'Shanti', 'Om Shanti Om', ['…kaun chukayega, Ramesh babu?', '…sirf main jaanti hoon, Ramesh babu.', '…bahut zyada hai, Ramesh babu.'], ['Devdas', 'Kabhi Khushi Kabhie Gham...', 'Veer-Zaara']),
      ends('Mogambo…', '…khush hua!', 'Mogambo', 'Mr. India', ['…wapas aayega!', '…sab jaanta hai!', '…bhookha hai!'], ['Sholay', 'Shaan', 'Agneepath']),
      ends('Bade bade deshon mein…', '…aisi chhoti chhoti baatein hoti rehti hain.', 'Raj', 'Dilwale Dulhania Le Jayenge', ['…log aksar kho jaate hain.', '…dil bhi bade hone chahiye.', '…pyaar ke liye waqt nahin hota.'], ['Kuch Kuch Hota Hai', 'Dil To Pagal Hai', 'Kabhi Khushi Kabhie Gham...']),
      ends('Kya hai tumhare paas?', 'Mere paas maa hai.', 'Ravi', 'Deewaar', ['Mere paas imaan hai.', 'Mere paas dost hain.', 'Mere paas dua hai.'], ['Sholay', 'Amar Akbar Anthony', 'Karan Arjun']),
      ends('Don ko pakadna mushkil hi nahin…', '…namumkin hai.', 'Don', 'Don (1978)', ['…khatarnaak bhi hai.', '…bahut mehnga bhi hai.', '…ek sapna hai.']),
      ends('Babumoshai, zindagi badi honi chahiye…', '…lambi nahin.', 'Anand', 'Anand', ['…dukhi nahin.', '…mehngi nahin.', '…aasaan nahin.'], ['Amar Prem', 'Bawarchi', 'Deewaar']),
      ends('How’s the josh?', 'High, sir!', 'The soldiers', 'Uri: The Surgical Strike', ['Always, sir!', 'Ready, sir!', 'Jai Hind, sir!'], ['Border', 'Lakshya', 'Shershaah']),
      ends('Haarkar jeetne wale ko…', '…baazigar kehte hain.', 'Ajay', 'Baazigar', ['…sikandar kehte hain.', '…khiladi kehte hain.', '…deewana kehte hain.']),
      ends('Picture abhi…', '…baaki hai, mere dost.', 'Om', 'Om Shanti Om', ['…shuru hui hai, mere dost.', '…khatam ho gayi, mere dost.', '…hit hai, mere dost.'], ['Main Hoon Na', 'Rangeela', 'Don (2006)']),
      ends('Rishte mein toh hum tumhare baap hote hain…', '…naam hai Shahenshah.', 'Shahenshah', 'Shahenshah', ['…naam hai Vijay.', '…naam hai Don.', '…naam hai Khiladi.']),
      ends('Crime Master Gogo naam hai mera. Aankhen nikaal ke…', '…gotiyan khelta hoon main.', 'Crime Master Gogo', 'Andaz Apna Apna', ['…jeb mein rakhta hoon main.', '…chashma pehnta hoon main.', '…duniya dekhta hoon main.'], ['Hera Pheri', 'Mr. India', 'Judwaa']),
      ends('Bete ko haath lagaane se pehle…', '…baap se baat kar.', 'Vikram Rathore', 'Jawan', ['…mujhse ijazat le.', '…sau baar soch le.', '…apna naam bata.'], ['Pathaan', 'Karan Arjun', 'Don 2'])
    ]
  };

  const HOLLYWOOD = {
    films: {'Gone with the Wind':1939, 'The Wizard of Oz':1939, 'Rebecca':1940, 'Citizen Kane':1941, 'The Maltese Falcon':1941, 'Casablanca':1942, 'Alice in Wonderland':1951, 'Spartacus':1960, 'Mary Poppins':1964, 'The Godfather':1972, 'Jaws':1975, 'Rocky':1976, 'Taxi Driver':1976, 'Star Wars':1977, 'Alien':1979,
      'The Shining':1980, 'Raging Bull':1980, 'The Empire Strikes Back':1980, 'E.T. the Extra-Terrestrial':1982, 'Return of the Jedi':1983, 'Scarface':1983, 'Ghostbusters':1984, 'The Terminator':1984, 'Back to the Future':1985, 'Top Gun':1986, 'RoboCop':1987, 'Predator':1987, 'Full Metal Jacket':1987, 'Big':1988, 'Die Hard':1988,
      'Dead Poets Society':1989, 'The Little Mermaid':1989, 'Home Alone':1990, 'Ghost':1990, 'Pretty Woman':1990, 'Goodfellas':1990, 'Total Recall':1990, 'Hook':1991, 'Terminator 2: Judgment Day':1991, 'A Few Good Men':1992, 'Jurassic Park':1993, 'Mrs. Doubtfire':1993, 'Groundhog Day':1993, 'The Firm':1993,
      'Forrest Gump':1994, 'The Mask':1994, 'Toy Story':1995, 'Apollo 13':1995, 'Braveheart':1995, 'Casino':1995, 'Jumanji':1995, 'Jerry Maguire':1996, 'Titanic':1997, 'Men in Black':1997, 'Good Will Hunting':1997, 'The Truman Show':1998, 'You’ve Got Mail':1998,
      'The Matrix':1999, 'Fight Club':1999, 'The Sixth Sense':1999, 'Notting Hill':1999, 'Runaway Bride':1999, 'Deep Blue Sea':1999, 'Star Wars: The Phantom Menace':1999, 'Gladiator':2000, 'Cast Away':2000, 'The Perfect Storm':2000, 'The Lord of the Rings: The Fellowship of the Ring':2001, 'Monsters, Inc.':2001, 'The Others':2001,
      'Catch Me If You Can':2002, 'Treasure Planet':2002, 'Finding Nemo':2003, 'Pirates of the Caribbean: The Curse of the Black Pearl':2003, 'Master and Commander: The Far Side of the World':2003, 'Love Actually':2003, 'School of Rock':2003, 'Mona Lisa Smile':2003, 'The Lord of the Rings: The Return of the King':2003,
      'The Notebook':2004, 'The Incredibles':2004, 'Troy':2004, 'Million Dollar Baby':2004, 'Shark Tale':2004, 'King Kong':2005, 'Charlie and the Chocolate Factory':2005, 'Harry Potter and the Goblet of Fire':2005, 'Cars':2006, 'Night at the Museum':2006, '300':2006, 'Ratatouille':2007, 'WALL-E':2008, 'Up':2009, 'Avatar':2009, 'Star Trek':2009,
      'Inception':2010, 'The Social Network':2010, 'Shutter Island':2010, 'Tangled':2010, 'Brave':2012, 'Life of Pi':2012, 'The Hobbit: An Unexpected Journey':2012, 'Frozen':2013, 'Gravity':2013, 'The Great Gatsby':2013, 'The Wolf of Wall Street':2013, 'Interstellar':2014, 'Whiplash':2014, 'The Imitation Game':2014, 'The Martian':2015,
      'La La Land':2016, 'Moana':2016, 'Zootopia':2016, 'First Man':2018, 'A Star Is Born':2018, 'Dune':2021, 'Barbie':2023, 'Oppenheimer':2023, 'Wicked':2024},
    movies: [
      emoji('🚢 🧊 💎 💔', 'Titanic', 'Life of Pi', 'Cast Away', 'The Notebook'),
      emoji('🦈 🏖️ 🚤 😱', 'Jaws', 'Finding Nemo', 'Cast Away', 'Life of Pi'),
      emoji('👽 🚲 🌕 📞', 'E.T. the Extra-Terrestrial', 'Men in Black', 'Alien', 'Back to the Future'),
      emoji('🦖 🏝️ 🧬 🚙', 'Jurassic Park', 'Avatar', 'Cast Away', 'King Kong'),
      emoji('🐠 🔍 🌊 🐢', 'Finding Nemo', 'Up', 'Life of Pi', 'Moana'),
      emoji('🏠 🎈 👴 👦', 'Up', 'Home Alone', 'Toy Story', 'WALL-E'),
      emoji('🤠 🚀 🧸 👦', 'Toy Story', 'Monsters, Inc.', 'WALL-E', 'Up'),
      emoji('🐀 🍲 🗼 ⭐', 'Ratatouille', 'Zootopia', 'Finding Nemo', 'The Incredibles'),
      emoji('💊 🕶️ 💻 🥄', 'The Matrix', 'Inception', 'Men in Black', 'The Terminator'),
      plot('Boy defends house', 'Home Alone', 'Mrs. Doubtfire', 'The Sixth Sense', 'E.T. the Extra-Terrestrial'),
      plot('Dreams within dreams', 'Inception', 'The Matrix', 'Interstellar', 'Shutter Island'),
      plot('Runner meets presidents', 'Forrest Gump', 'Cast Away', 'Rocky', 'The Truman Show'),
      plot('Teenager meets parents', 'Back to the Future', 'E.T. the Extra-Terrestrial', 'Ghostbusters', 'The Terminator'),
      plot('Volleyball becomes friend', 'Cast Away', 'Life of Pi', 'The Martian', 'Titanic'),
      plot('Tiger shares lifeboat', 'Life of Pi', 'Cast Away', 'Jumanji', 'Titanic'),
      plot('Whole life televised', 'The Truman Show', 'The Social Network', 'Groundhog Day', 'The Mask'),
      plot('Botanist grows potatoes', 'The Martian', 'Interstellar', 'Gravity', 'Cast Away'),
      plot('Paranormal pest control', 'Ghostbusters', 'Men in Black', 'The Sixth Sense', 'Night at the Museum'),
      place('New York and Sicily, 1972', 'The Godfather', 'Goodfellas', 'Scarface', 'Taxi Driver'),
      place('Philadelphia, 1976', 'Rocky', 'Taxi Driver', 'Raging Bull', 'Million Dollar Baby'),
      place('Rome, 2000', 'Gladiator', 'Braveheart', '300', 'Troy'),
      place('Pandora, 2009', 'Avatar', 'Star Trek', 'Dune', 'Interstellar'),
      place('Arendelle, 2013', 'Frozen', 'Tangled', 'Brave', 'Moana'),
      place('Griffith Observatory, 2016', 'La La Land', 'Whiplash', 'Pretty Woman', 'A Star Is Born'),
      place('Los Alamos, 2023', 'Oppenheimer', 'Barbie', 'The Imitation Game', 'Dune')
    ],
    stars: [
      star('Leonardo DiCaprio', ['Arnie in What’s Eating Gilbert Grape (1993)', 'A con man in Catch Me If You Can', 'Won his first Oscar for The Revenant', 'Jack in Titanic'], ['Brad Pitt', 'Matt Damon', 'Johnny Depp', 'Tobey Maguire', 'Ethan Hawke']),
      star('Tom Hanks', ['The sitcom Bosom Buddies', 'The voice of Woody in Toy Story', 'Won Oscars two years in a row', 'Forrest Gump'], ['Tim Allen', 'Robin Williams', 'Kevin Costner', 'Bill Murray', 'Dustin Hoffman']),
      star('Tom Cruise', ['Slides across the floor in Risky Business (1983)', 'The sports agent Jerry Maguire', 'Hung from the side of a flying plane for a stunt', 'Ethan Hunt in Mission: Impossible'], ['Brad Pitt', 'Keanu Reeves', 'Val Kilmer', 'Kevin Costner', 'Matt Damon']),
      star('Meryl Streep', ['The Deer Hunter (1978)', 'Margaret Thatcher in The Iron Lady', 'Has more Oscar nominations than any other actor', 'Miranda in The Devil Wears Prada'], ['Glenn Close', 'Helen Mirren', 'Judi Dench', 'Diane Keaton', 'Sigourney Weaver']),
      star('Julia Roberts', ['Mystic Pizza (1988)', 'A film star in Notting Hill', 'Won an Oscar for Erin Brockovich', 'Vivian in Pretty Woman'], ['Sandra Bullock', 'Meg Ryan', 'Cameron Diaz', 'Demi Moore', 'Nicole Kidman']),
      star('Brad Pitt', ['A charming thief in Thelma & Louise (1991)', 'Billy Beane in Moneyball', 'Won an Oscar for Once Upon a Time in Hollywood', 'Tyler Durden in Fight Club'], ['Tom Cruise', 'George Clooney', 'Matt Damon', 'Leonardo DiCaprio', 'Johnny Depp']),
      star('Keanu Reeves', ['Ted in Bill & Ted’s Excellent Adventure (1989)', 'A cop on a runaway bus in Speed', 'Plays bass in the band Dogstar', 'Neo in The Matrix'], ['Laurence Fishburne', 'Johnny Depp', 'Nicolas Cage', 'Hugo Weaving', 'Will Smith']),
      star('Jim Carrey', ['The sketch show In Living Color', 'The Grinch, in 2000', 'A Canadian who played Dr. Robotnik in the Sonic films', 'Truman in The Truman Show'], ['Adam Sandler', 'Mike Myers', 'Robin Williams', 'Ben Stiller', 'Steve Martin']),
      star('Sandra Bullock', ['Demolition Man (1993)', 'Drives the bus in Speed', 'Won an Oscar for The Blind Side', 'Lost in space in Gravity'], ['Julia Roberts', 'Meg Ryan', 'Jennifer Aniston', 'Cameron Diaz', 'Jodie Foster']),
      star('Harrison Ford', ['American Graffiti (1973)', 'Deckard in Blade Runner', 'Was a carpenter before he was famous', 'Indiana Jones'], ['Mel Gibson', 'Sean Connery', 'Kurt Russell', 'Richard Gere', 'Mark Hamill']),
      star('Emma Stone', ['Superbad (2007)', 'Olive in Easy A', 'Won her second Oscar for Poor Things', 'Mia in La La Land'], ['Jennifer Lawrence', 'Emma Watson', 'Anne Hathaway', 'Anna Kendrick', 'Amy Adams']),
      star('Natalie Portman', ['A 12-year-old girl in Léon (1994)', 'Padmé in Star Wars', 'Studied psychology at Harvard', 'Nina in Black Swan'], ['Keira Knightley', 'Mila Kunis', 'Winona Ryder', 'Scarlett Johansson', 'Kirsten Dunst']),
      star('Kate Winslet', ['Heavenly Creatures (1994)', 'Clementine in Eternal Sunshine of the Spotless Mind', 'Won an Oscar for The Reader', 'Rose in Titanic'], ['Cate Blanchett', 'Kate Beckinsale', 'Nicole Kidman', 'Emily Blunt', 'Rachel Weisz']),
      star('Denzel Washington', ['The hospital drama St. Elsewhere', 'The coach in Remember the Titans', 'Won an Oscar for Training Day', 'Malcolm X'], ['Morgan Freeman', 'Samuel L. Jackson', 'Will Smith', 'Jamie Foxx', 'Laurence Fishburne']),
      star('Arnold Schwarzenegger', ['Conan the Barbarian (1982)', 'An undercover teacher in Kindergarten Cop', 'Was governor of California', 'The Terminator'], ['Sylvester Stallone', 'Bruce Willis', 'Jean-Claude Van Damme', 'Dolph Lundgren', 'Kurt Russell']),
      star('Sylvester Stallone', ['The Lords of Flatbush (1974)', 'John Rambo', 'Wrote the script of his most famous film', 'Rocky Balboa'], ['Arnold Schwarzenegger', 'Bruce Willis', 'Mel Gibson', 'Dolph Lundgren', 'Robert De Niro']),
      star('Cate Blanchett', ['The queen in Elizabeth (1998)', 'A version of Bob Dylan in I’m Not There', 'Won an Oscar for Blue Jasmine', 'Galadriel in The Lord of the Rings'], ['Nicole Kidman', 'Kate Winslet', 'Tilda Swinton', 'Naomi Watts', 'Rachel Weisz']),
      star('Ryan Gosling', ['The Mickey Mouse Club, as a boy', 'Noah in The Notebook', 'Learned the piano for La La Land', 'Ken in Barbie'], ['Ryan Reynolds', 'Bradley Cooper', 'Jake Gyllenhaal', 'Joseph Gordon-Levitt', 'Chris Pine']),
      star('Daniel Radcliffe', ['David Copperfield on the BBC (1999)', 'The young lawyer in The Woman in Black', 'Played Weird Al Yankovic in a comedy about his life', 'Harry Potter'], ['Elijah Wood', 'Rupert Grint', 'Robert Pattinson', 'Tom Felton', 'Eddie Redmayne']),
      star('Jennifer Lawrence', ['Winter’s Bone (2010)', 'Mystique in X-Men: First Class', 'Won an Oscar at 22, for Silver Linings Playbook', 'Katniss in The Hunger Games'], ['Emma Stone', 'Shailene Woodley', 'Kristen Stewart', 'Anne Hathaway', 'Margot Robbie'])
    ],
    lines: [
      which('I’ll be back.', 'The Terminator', 'The Terminator', ['RoboCop', 'Die Hard', 'Rocky']),
      which('Here’s looking at you, kid.', 'Casablanca', 'Rick', ['Gone with the Wind', 'Citizen Kane', 'The Maltese Falcon'], ['Ilsa', 'Sam', 'Captain Renault']),
      which('May the Force be with you.', 'Star Wars', '', ['Star Trek', 'Alien', 'E.T. the Extra-Terrestrial']),
      which('Carpe diem. Seize the day, boys.', 'Dead Poets Society', 'John Keating', ['Good Will Hunting', 'Mona Lisa Smile', 'School of Rock'], ['Neil’s father', 'Todd Anderson', 'Mr. Nolan']),
      which('I see dead people.', 'The Sixth Sense', 'Cole', ['The Others', 'Ghost', 'The Shining'], ['Malcolm Crowe', 'Cole’s mother', 'Kyra']),
      which('You had me at hello.', 'Jerry Maguire', 'Dorothy Boyd', ['Notting Hill', 'Pretty Woman', 'You’ve Got Mail'], ['Jerry Maguire', 'Rod Tidwell', 'Avery Bishop']),
      which('But why is the rum gone?', 'Pirates of the Caribbean: The Curse of the Black Pearl', 'Captain Jack Sparrow', ['Hook', 'Master and Commander: The Far Side of the World', 'Treasure Planet'], ['Elizabeth Swann', 'Captain Barbossa', 'Will Turner']),
      which('Are you not entertained?', 'Gladiator', 'Maximus', ['Troy', 'Braveheart', 'Spartacus'], ['Commodus', 'Proximo', 'Juba']),
      said('Hasta la vista, baby.', 'The T-800', 'Terminator 2: Judgment Day', ['The T-1000', 'Sarah Connor', 'Miles Dyson'], ['The Terminator', 'Total Recall', 'Predator']),
      said('I’m the king of the world!', 'Jack', 'Titanic', ['Rose', 'Cal', 'Captain Smith'], ['The Wolf of Wall Street', 'The Great Gatsby', 'Catch Me If You Can']),
      said('No. I am your father.', 'Darth Vader', 'The Empire Strikes Back', ['Obi-Wan Kenobi', 'The Emperor', 'Yoda'], ['Star Wars', 'Return of the Jedi', 'Star Wars: The Phantom Menace']),
      said('You can’t handle the truth!', 'Colonel Jessep', 'A Few Good Men', ['Lieutenant Kaffee', 'Captain Ross', 'Lieutenant Kendrick'], ['Top Gun', 'The Firm', 'Full Metal Jacket']),
      said('Houston, we have a problem.', 'Jim Lovell', 'Apollo 13', ['Fred Haise', 'Gene Kranz', 'Ken Mattingly'], ['Interstellar', 'The Martian', 'First Man']),
      said('Say hello to my little friend!', 'Tony Montana', 'Scarface', ['Manny', 'Sosa', 'Frank Lopez'], ['The Godfather', 'Goodfellas', 'Casino']),
      said('You’re gonna need a bigger boat.', 'Chief Brody', 'Jaws', ['Quint', 'Matt Hooper', 'Mayor Vaughn'], ['Titanic', 'Deep Blue Sea', 'The Perfect Storm']),
      said('You shall not pass!', 'Gandalf', 'The Lord of the Rings: The Fellowship of the Ring', ['Aragorn', 'Saruman', 'Elrond'], ['The Lord of the Rings: The Return of the King', 'The Hobbit: An Unexpected Journey', 'Harry Potter and the Goblet of Fire']),
      ends('My mama always said life was like a box of chocolates…', '…you never know what you’re gonna get.', 'Forrest Gump', 'Forrest Gump', ['…it’s gone before you know it.', '…the best ones go first.', '…it’s sweeter when you share it.'], ['Big', 'Charlie and the Chocolate Factory', 'Cast Away']),
      ends('Frankly, my dear…', '…I don’t give a damn.', 'Rhett Butler', 'Gone with the Wind', ['…I’ve had quite enough.', '…I never loved you.', '…it’s far too late.'], ['Casablanca', 'The Wizard of Oz', 'Rebecca']),
      ends('Toto, I’ve a feeling we’re not…', '…in Kansas anymore.', 'Dorothy', 'The Wizard of Oz', ['…alone in this forest.', '…on the right road.', '…going to make it home.'], ['Alice in Wonderland', 'Mary Poppins', 'Wicked']),
      ends('Just keep…', '…swimming.', 'Dory', 'Finding Nemo', ['…smiling.', '…breathing.', '…looking.'], ['The Little Mermaid', 'Moana', 'Shark Tale']),
      ends('To infinity…', '…and beyond!', 'Buzz Lightyear', 'Toy Story', ['…and back again!', '…or bust!', '…and home by dinner!'], ['WALL-E', 'Monsters, Inc.', 'Cars']),
      ends('The first rule of Fight Club is…', '…you do not talk about Fight Club.', 'Tyler Durden', 'Fight Club', ['…no phones and no names.', '…you have to win.', '…always bring a friend.']),
      ends('I’m also just a girl, standing in front of a boy…', '…asking him to love her.', 'Anna Scott', 'Notting Hill', ['…hoping he’ll look up.', '…who sells travel books.', '…with no idea what to say.'], ['Pretty Woman', 'Love Actually', 'Runaway Bride']),
      ends('Roads? Where we’re going…', '…we don’t need roads.', 'Doc Brown', 'Back to the Future', ['…there’s no speed limit.', '…nobody has a map.', '…you’ll need a seat belt.'], ['Ghostbusters', 'Star Wars', 'The Terminator']),
      ends('I’m gonna make him an offer…', '…he can’t refuse.', 'Vito Corleone', 'The Godfather', ['…he’ll never forget.', '…and smile while I do it.', '…only once.'], ['Scarface', 'Goodfellas', 'Casino'])
    ]
  };

  const ANIME = {                                                              // the movies are anime films, the stars are characters, and the lines come from shows
    films: {'Nausicaä of the Valley of the Wind':1984, 'Castle in the Sky':1986, 'My Neighbor Totoro':1988, 'Grave of the Fireflies':1988, 'Akira':1988, 'Kiki’s Delivery Service':1989, 'Porco Rosso':1992, 'Ghost in the Shell':1995, 'Whisper of the Heart':1995, 'Princess Mononoke':1997,
      'Spirited Away':2001, 'Cowboy Bebop: The Movie':2001, 'Millennium Actress':2001, 'Tokyo Godfathers':2003, 'Howl’s Moving Castle':2004, 'Paprika':2006, 'The Girl Who Leapt Through Time':2006, 'Ponyo':2008, 'Summer Wars':2009, 'The Secret World of Arrietty':2010, 'Wolf Children':2012, 'The Wind Rises':2013,
      'The Boy and the Beast':2015, 'Your Name':2016, 'A Silent Voice':2016, 'In This Corner of the World':2016, 'Weathering with You':2019, 'Demon Slayer: Mugen Train':2020, 'Belle':2021, 'Jujutsu Kaisen 0':2021, 'Suzume':2022, 'One Piece Film: Red':2022, 'The First Slam Dunk':2022, 'The Boy and the Heron':2023},
    movies: [
      emoji('👧 🐷 🐉 ♨️', 'Spirited Away', 'Howl’s Moving Castle', 'Ponyo', 'My Neighbor Totoro'),
      emoji('☄️ 👫 🔄 🏔️', 'Your Name', 'Weathering with You', 'Suzume', 'A Silent Voice'),
      emoji('🧹 🐱 📦 🥖', 'Kiki’s Delivery Service', 'Howl’s Moving Castle', 'Whisper of the Heart', 'Ponyo'),
      emoji('🐺 👧 🌲 ⚔️', 'Princess Mononoke', 'Nausicaä of the Valley of the Wind', 'Castle in the Sky', 'Spirited Away'),
      emoji('🐠 👧 🌊 🍜', 'Ponyo', 'Suzume', 'Kiki’s Delivery Service', 'The Secret World of Arrietty'),
      emoji('🚂 👹 ⚔️ 🔥', 'Demon Slayer: Mugen Train', 'Jujutsu Kaisen 0', 'Spirited Away', 'One Piece Film: Red'),
      emoji('🚪 🪑 🐈 🌏', 'Suzume', 'Weathering with You', 'Howl’s Moving Castle', 'The Boy and the Heron'),
      emoji('👦 🐦 🔥 🦜', 'The Boy and the Heron', 'Suzume', 'Grave of the Fireflies', 'The Wind Rises'),
      plot('Sunshine girl prays', 'Weathering with You', 'Your Name', 'Suzume', 'Ponyo'),
      plot('Catbus saves day', 'My Neighbor Totoro', 'Kiki’s Delivery Service', 'Ponyo', 'Spirited Away'),
      plot('Witch curses hatmaker', 'Howl’s Moving Castle', 'Kiki’s Delivery Service', 'Spirited Away', 'Castle in the Sky'),
      plot('Bully seeks forgiveness', 'A Silent Voice', 'Your Name', 'Wolf Children', 'Whisper of the Heart'),
      plot('Schoolgirl rewinds time', 'The Girl Who Leapt Through Time', 'Your Name', 'Paprika', 'Summer Wars'),
      plot('Mother raises werewolves', 'Wolf Children', 'Princess Mononoke', 'The Boy and the Beast', 'Ponyo'),
      plot('Dreams invade reality', 'Paprika', 'Ghost in the Shell', 'Akira', 'Summer Wars'),
      plot('Two wartime orphans', 'Grave of the Fireflies', 'The Wind Rises', 'The Boy and the Heron', 'In This Corner of the World'),
      plot('Pig flies seaplane', 'Porco Rosso', 'The Wind Rises', 'Castle in the Sky', 'Kiki’s Delivery Service'),
      plot('Tiny people borrow', 'The Secret World of Arrietty', 'Ponyo', 'My Neighbor Totoro', 'Whisper of the Heart'),
      plot('Cyborg hunts hacker', 'Ghost in the Shell', 'Akira', 'Paprika', 'Perfect Blue'),
      plot('Christmas baby found', 'Tokyo Godfathers', 'Wolf Children', 'Millennium Actress', 'Paprika'),
      place('Laputa, 1986', 'Castle in the Sky', 'Nausicaä of the Valley of the Wind', 'Howl’s Moving Castle', 'Porco Rosso'),
      place('Neo-Tokyo, 1988', 'Akira', 'Ghost in the Shell', 'Paprika', 'My Neighbor Totoro'),
      place('The world of OZ, 2009', 'Summer Wars', 'Paprika', 'Belle', 'The Girl Who Leapt Through Time'),
      place('Elegia, 2022', 'One Piece Film: Red', 'Suzume', 'The First Slam Dunk', 'Jujutsu Kaisen 0')
    ],
    stars: [
      star('Naruto Uzumaki', ['Shadow clones, and a spinning ball of chakra', 'The Hidden Leaf Village', 'Sasuke, Sakura and Kakashi', 'Eats ramen and wants to be Hokage'], ['Ichigo Kurosaki', 'Monkey D. Luffy', 'Asta', 'Natsu Dragneel', 'Gon Freecss']),
      star('Monkey D. Luffy', ['A body that stretches like rubber', 'East Blue, and then a ship called the Thousand Sunny', 'Zoro, Nami and Sanji', 'A straw hat, and he can’t swim'], ['Naruto Uzumaki', 'Son Goku', 'Natsu Dragneel', 'Gon Freecss', 'Portgas D. Ace']),
      star('Son Goku', ['The Kamehameha wave', 'Born on Planet Vegeta, raised on Earth', 'Krillin, Piccolo and Vegeta', 'Hair that turns gold when he powers up'], ['Naruto Uzumaki', 'Saitama', 'Yusuke Urameshi', 'Ichigo Kurosaki', 'All Might']),
      star('Light Yagami', ['A notebook with deadly rules', 'The Kanto region of Japan', 'A shinigami who loves apples, and a detective who loves sweets', 'A top student the world knows as Kira'], ['Lelouch Lamperouge', 'Near', 'Ken Kaneki', 'Johan Liebert', 'Sasuke Uchiha']),
      star('Eren Yeager', ['Turns into a Titan', 'Shiganshina, behind the walls', 'Mikasa and Armin', 'Wants to wipe out every Titan'], ['Levi Ackerman', 'Tanjiro Kamado', 'Edward Elric', 'Ken Kaneki', 'Shinji Ikari']),
      star('Tanjiro Kamado', ['A black sword and Water Breathing', 'A mountain home where his family sold charcoal', 'His sister Nezuko, Zenitsu and Inosuke', 'Checkered green coat, and earrings like the sun'], ['Inuyasha', 'Yuji Itadori', 'Kenshin Himura', 'Roronoa Zoro', 'Izuku Midoriya']),
      star('Ash Ketchum', ['A yellow partner with electric cheeks', 'Pallet Town', 'Misty, Brock and Team Rocket', 'Wears a cap, and wants to be the very best'], ['Yugi Muto', 'Tai Kamiya', 'Gon Freecss', 'Tsubasa Ozora', 'Naruto Uzumaki']),
      star('Edward Elric', ['Alchemy, just by clapping his hands', 'Resembool, a village in Amestris', 'His brother Alphonse, and Winry the mechanic', 'A metal arm and leg, and don’t call him short'], ['Roy Mustang', 'Vash the Stampede', 'Allen Walker', 'Eren Yeager', 'Spike Spiegel']),
      star('Spike Spiegel', ['Jeet Kune Do and a Jericho pistol', 'Born on Mars, lives on a spaceship', 'Jet Black, Faye Valentine and a corgi named Ein', 'A bounty hunter in a blue suit, with green hair'], ['Vash the Stampede', 'Arsène Lupin III', 'Mugen', 'Roy Mustang', 'Levi Ackerman']),
      star('Usagi Tsukino (Sailor Moon)', ['A tiara and a magic wand', 'Tokyo’s Azabu-Juban district', 'Ami, Rei, Makoto, Minako and a cat named Luna', 'Two buns with long blonde pigtails, and a sailor suit'], ['Sakura Kinomoto', 'Kagome Higurashi', 'Nami', 'Mikasa Ackerman', 'Madoka Kaname']),
      star('Saitama', ['One punch', 'An apartment in City Z', 'His student Genos, a cyborg', 'Bald, in a yellow suit with a white cape, and bored of winning'], ['All Might', 'Son Goku', 'Shigeo Kageyama', 'Tatsumaki', 'Garou']),
      star('Izuku Midoriya', ['One For All, a power handed down to him', 'U.A. High School', 'Bakugo, Ochaco and All Might', 'Green hair, and notebooks full of notes on heroes'], ['Yuji Itadori', 'Asta', 'Gon Freecss', 'Shinji Ikari', 'Ichigo Kurosaki']),
      star('Satoru Gojo', ['Infinity, which keeps anyone from touching him', 'Tokyo Jujutsu High, as a teacher', 'His students Yuji, Megumi and Nobara', 'White hair and a blindfold'], ['Kakashi Hatake', 'Levi Ackerman', 'Sukuna', 'Kento Nanami', 'Killua Zoldyck']),
      star('Doraemon', ['A pocket full of gadgets', 'The 22nd century, and a closet in Tokyo', 'Nobita, Shizuka and Gian', 'A blue robot cat who loves dorayaki'], ['Shin-chan', 'Pikachu', 'Totoro', 'Astro Boy', 'Hello Kitty']),
      star('Lelouch Lamperouge', ['A power called Geass, in his left eye', 'Area 11, which used to be Japan', 'C.C., Suzaku and his sister Nunnally', 'A masked rebel named Zero'], ['Light Yagami', 'Kiritsugu Emiya', 'Shinji Ikari', 'Heero Yuy', 'Griffith']),
      star('Levi Ackerman', ['Two blades, and ODM gear to swing through the air', 'The underground city below the capital', 'Erwin and Hange', 'Humanity’s strongest soldier, who loves to clean'], ['Satoru Gojo', 'Roy Mustang', 'Spike Spiegel', 'Sasuke Uchiha', 'Roronoa Zoro']),
      star('Anya Forger', ['Reads minds', 'An apartment in Berlint, Ostania', 'A spy father, an assassin mother and a dog named Bond', 'Pink hair, and loves peanuts and spy cartoons'], ['Chiyo Sakura', 'Nezuko Kamado', 'Sakura Kinomoto', 'Megumin', 'Kanna Kamui']),
      star('Ichigo Kurosaki', ['A giant sword named Zangetsu', 'Karakura Town', 'Rukia, Orihime, Chad and Uryu', 'A substitute Soul Reaper with orange hair'], ['Naruto Uzumaki', 'Yusuke Urameshi', 'Natsu Dragneel', 'Kenshin Himura', 'Inuyasha']),
      star('Gon Freecss', ['Jajanken, a punch named after rock, paper, scissors', 'Whale Island', 'Killua, Kurapika and Leorio', 'Looking for his father, fishing rod in hand'], ['Naruto Uzumaki', 'Ash Ketchum', 'Monkey D. Luffy', 'Edward Elric', 'Izuku Midoriya']),
      star('Shinji Ikari', ['Pilots a giant called Unit-01', 'Tokyo-3', 'Rei, Asuka and Misato', 'A shy boy of 14 whose father commands NERV'], ['Lelouch Lamperouge', 'Amuro Ray', 'Simon', 'Heero Yuy', 'Light Yagami'])
    ],
    lines: [
      which('I’m gonna be King of the Pirates!', 'One Piece', 'Monkey D. Luffy', ['Naruto', 'Fairy Tail', 'Black Clover'], ['Roronoa Zoro', 'Shanks', 'Usopp']),
      which('Believe it!', 'Naruto', 'Naruto Uzumaki', ['Bleach', 'My Hero Academia', 'One Piece']),
      which('It’s over 9000!', 'Dragon Ball Z', 'Vegeta', ['One-Punch Man', 'Yu Yu Hakusho', 'Naruto'], ['Nappa', 'Goku', 'Frieza']),
      which('You are already dead.', 'Fist of the North Star', 'Kenshiro', ['Berserk', 'Dragon Ball Z', 'JoJo’s Bizarre Adventure'], ['Raoh', 'Toki', 'Shin']),
      which('It’s time to duel!', 'Yu-Gi-Oh!', 'Yugi Muto', ['Pokémon', 'Beyblade', 'Bakugan'], ['Téa', 'Tristan', 'Mokuba']),
      which('I’m just a guy who’s a hero for fun.', 'One-Punch Man', 'Saitama', ['My Hero Academia', 'Mob Psycho 100', 'Tiger & Bunny'], ['Genos', 'Mumen Rider', 'King']),
      which('Waku waku!', 'SPY×FAMILY', 'Anya', ['Kaguya-sama: Love Is War', 'Nichijou', 'Toradora!'], ['Yor', 'Becky', 'Franky']),
      which('I mustn’t run away.', 'Neon Genesis Evangelion', 'Shinji', ['Mobile Suit Gundam', 'Code Geass', 'Darling in the Franxx'], ['Rei', 'Asuka', 'Kaworu']),
      which('Oh? You’re approaching me?', 'JoJo’s Bizarre Adventure', 'Dio', ['Fist of the North Star', 'Hunter x Hunter', 'Berserk'], ['Jotaro', 'Joseph', 'Polnareff']),
      which('Throughout heaven and earth, I alone am the honored one.', 'Jujutsu Kaisen', 'Satoru Gojo', ['Demon Slayer', 'Chainsaw Man', 'Bleach'], ['Sukuna', 'Suguru Geto', 'Toji Fushiguro']),
      said('Whatever happens, happens.', 'Spike Spiegel', 'Cowboy Bebop', ['Jet Black', 'Faye Valentine', 'Vicious'], ['Trigun', 'Samurai Champloo', 'Outlaw Star']),
      said('I am the hope of the universe. I am the answer to all living things that cry out for peace.', 'Goku', 'Dragon Ball Z', ['Piccolo', 'Gohan', 'Vegeta'], ['Saint Seiya', 'Sailor Moon', 'One-Punch Man']),
      said('It’s fine now. Why? Because I am here!', 'All Might', 'My Hero Academia', ['Endeavor', 'Shoto Todoroki', 'Eraser Head'], ['One-Punch Man', 'Tiger & Bunny', 'Fairy Tail']),
      said('I never go back on my word. That’s my ninja way!', 'Naruto Uzumaki', 'Naruto', ['Sasuke Uchiha', 'Kakashi Hatake', 'Shikamaru Nara']),
      said('I want to live! Take me out to sea with you!', 'Nico Robin', 'One Piece', ['Nami', 'Boa Hancock', 'Princess Vivi'], ['Fairy Tail', 'Black Lagoon', 'Attack on Titan']),
      ends('I’ll take a potato chip…', '…and eat it!', 'Light Yagami', 'Death Note', ['…and write with it!', '…and share it!', '…and save it for later!'], ['Code Geass', 'Tokyo Ghoul', 'Food Wars!']),
      ends('In the name of the Moon…', '…I’ll punish you!', 'Sailor Moon', 'Sailor Moon', ['…go to sleep!', '…tell the truth!', '…give it back!']),
      ends('Prepare for trouble…', '…and make it double!', 'Team Rocket', 'Pokémon', ['…and here comes the rubble!', '…and burst your bubble!', '…on the double!'], ['Digimon Adventure', 'Yu-Gi-Oh!', 'Beyblade']),
      ends('A lesson without pain is…', '…meaningless.', 'Edward Elric', 'Fullmetal Alchemist', ['…a gift.', '…too easy.', '…soon forgotten.'], ['Naruto', 'Attack on Titan', 'Soul Eater']),
      ends('If you win, you live. If you lose, you die. If you don’t fight…', '…you can’t win!', 'Eren Yeager', 'Attack on Titan', ['…you’re already dead!', '…nobody will!', '…you’ll regret it!'], ['Demon Slayer', 'Tokyo Ghoul', 'Vinland Saga']),
      ends('Set your heart…', '…ablaze!', 'Kyojuro Rengoku', 'Demon Slayer', ['…free!', '…at ease!', '…in stone!'], ['Jujutsu Kaisen', 'Black Clover', 'Fire Force']),
      ends('Go beyond!', 'Plus Ultra!', 'All Might', 'My Hero Academia', ['Full Power!', 'Never stop!', 'One For All!'], ['One-Punch Man', 'Haikyu!!', 'Black Clover']),
      ends('Those who break the rules are scum, but those who abandon their friends…', '…are worse than scum.', 'Kakashi Hatake', 'Naruto', ['…will never be ninja.', '…have already lost.', '…break their own hearts.'], ['Bleach', 'Hunter x Hunter', 'Fairy Tail']),
      ends('Humankind cannot gain anything without first…', '…giving something in return.', 'Alphonse Elric', 'Fullmetal Alchemist', ['…losing everything.', '…learning to wait.', '…asking the stars.'], ['Black Clover', 'Death Note', 'The Seven Deadly Sins'])
    ]
  };

  const SITCOMS = {
    films: {'The Brady Bunch':1969, 'Happy Days':1974, 'Fawlty Towers':1975, 'Only Fools and Horses':1981, 'Cheers':1982, 'Blackadder':1983, 'Night Court':1984, 'Full House':1987, 'Saved by the Bell':1989, 'Family Matters':1989, 'Seinfeld':1989, 'The Simpsons':1989, 'Mr. Bean':1990, 'The Fresh Prince of Bel-Air':1990,
      'Home Improvement':1991, 'Frasier':1993, 'Friends':1994, 'Hum Paanch':1995, 'Everybody Loves Raymond':1996, 'King of the Hill':1997, 'South Park':1997, 'That ’70s Show':1998, 'Will & Grace':1998, 'Family Guy':1999, 'Malcolm in the Middle':2000, 'Scrubs':2001, 'Khichdi':2002, 'Two and a Half Men':2003,
      'Sarabhai vs Sarabhai':2004, 'The Office':2005, 'How I Met Your Mother':2005, 'It’s Always Sunny in Philadelphia':2005, 'Everybody Hates Chris':2005, 'The IT Crowd':2006, 'The Big Bang Theory':2007, 'Taarak Mehta Ka Ooltah Chashmah':2008, 'Parks and Recreation':2009, 'Modern Family':2009, 'Community':2009,
      '2 Broke Girls':2011, 'New Girl':2011, 'Brooklyn Nine-Nine':2013, 'The Goldbergs':2013, 'Silicon Valley':2014, 'Schitt’s Creek':2015, 'Superstore':2015, 'Bhabiji Ghar Par Hain!':2015, 'The Good Place':2016, 'Young Sheldon':2017, 'Derry Girls':2018, 'Ted Lasso':2020, 'Ghosts':2021, 'Abbott Elementary':2021},
    movies: [
      emoji('☕ 🛋️ 🗽 🦞', 'Friends', 'How I Met Your Mother', 'Seinfeld', 'New Girl'),
      emoji('🤓 ⚛️ 💥 🛋️', 'The Big Bang Theory', 'The IT Crowd', 'Young Sheldon', 'Silicon Valley'),
      emoji('☂️ 💛 👰 🗽', 'How I Met Your Mother', 'Friends', 'Everybody Loves Raymond', 'Will & Grace'),
      emoji('🍩 🎷 🛹 ☢️', 'The Simpsons', 'Family Guy', 'South Park', 'King of the Hill'),
      emoji('🧸 🚗 🤐 🦃', 'Mr. Bean', 'Fawlty Towers', 'The IT Crowd', 'Blackadder'),
      emoji('🌉 👮 9️⃣ 9️⃣', 'Brooklyn Nine-Nine', 'The Office', 'New Girl', 'Night Court'),
      emoji('🏀 🚕 🤴 🌴', 'The Fresh Prince of Bel-Air', 'Full House', 'Family Matters', 'Everybody Hates Chris'),
      plot('Show about nothing', 'Seinfeld', 'Friends', 'Frasier', 'Cheers'),
      plot('Rich family, motel', 'Schitt’s Creek', 'Modern Family', 'The Good Place', '2 Broke Girls'),
      plot('Basement tech support', 'The IT Crowd', 'The Big Bang Theory', 'Silicon Valley', 'Community'),
      plot('Monisha shocks Maya', 'Sarabhai vs Sarabhai', 'Khichdi', 'Taarak Mehta Ka Ooltah Chashmah', 'Hum Paanch'),
      plot('Hotel owner panics', 'Fawlty Towers', 'Mr. Bean', 'Only Fools and Horses', 'Blackadder'),
      plot('Jingle writer’s houseguests', 'Two and a Half Men', 'Everybody Loves Raymond', 'Modern Family', 'Malcolm in the Middle'),
      plot('Afterlife, by mistake', 'The Good Place', 'Community', 'Schitt’s Creek', 'Superstore'),
      plot('Study group shenanigans', 'Community', 'Saved by the Bell', 'That ’70s Show', 'Scrubs'),
      plot('Dad, uncle, comedian', 'Full House', 'Home Improvement', 'Two and a Half Men', 'The Brady Bunch'),
      plot('American coaches soccer', 'Ted Lasso', 'Derry Girls', 'Parks and Recreation', 'Community'),
      place('A bar in Boston, 1982', 'Cheers', 'Frasier', 'Seinfeld', 'Night Court'),
      place('Seattle, 1993', 'Frasier', 'Cheers', 'Seinfeld', 'Friends'),
      place('Point Place, 1998', 'That ’70s Show', 'Happy Days', 'Malcolm in the Middle', 'Will & Grace'),
      place('Scranton, 2005', 'The Office', 'Parks and Recreation', 'Superstore', 'Brooklyn Nine-Nine'),
      place('Gokuldham Society, 2008', 'Taarak Mehta Ka Ooltah Chashmah', 'Khichdi', 'Sarabhai vs Sarabhai', 'Bhabiji Ghar Par Hain!'),
      place('Pawnee, 2009', 'Parks and Recreation', 'Community', 'Modern Family', 'The Office'),
      place('A school in Philadelphia, 2021', 'Abbott Elementary', 'It’s Always Sunny in Philadelphia', 'The Goldbergs', 'Ghosts')
    ],
    stars: [
      star('Jennifer Aniston', ['Leprechaun (1993)', 'Bruce Almighty, with Jim Carrey', 'One of her haircuts was copied around the world', 'Rachel in Friends'], ['Courteney Cox', 'Lisa Kudrow', 'Julia Louis-Dreyfus', 'Kaley Cuoco', 'Christina Applegate']),
      star('Matt LeBlanc', ['A Heinz ketchup commercial (1987)', 'Lost in Space (1998)', 'Presented Top Gear', 'Joey in Friends'], ['Matthew Perry', 'David Schwimmer', 'Ashton Kutcher', 'Charlie Sheen', 'Ray Romano']),
      star('Matthew Perry', ['The sitcom Second Chance (1987)', 'The Whole Nine Yards, with Bruce Willis', 'Was a top junior tennis player in Canada', 'Chandler in Friends'], ['Matt LeBlanc', 'David Schwimmer', 'Paul Rudd', 'Jason Segel', 'Zach Braff']),
      star('David Schwimmer', ['A lawyer in NYPD Blue', 'Captain Sobel in Band of Brothers', 'The voice of the giraffe in Madagascar', 'Ross in Friends'], ['Matthew Perry', 'Matt LeBlanc', 'Jerry Seinfeld', 'Ty Burrell', 'Ray Romano']),
      star('Lisa Kudrow', ['The waitress Ursula in Mad About You', 'Romy and Michele’s High School Reunion', 'Has a degree in biology', 'Phoebe in Friends'], ['Courteney Cox', 'Jennifer Aniston', 'Jane Krakowski', 'Megan Mullally', 'Debra Messing']),
      star('Steve Carell', ['A reporter on The Daily Show', 'The 40-Year-Old Virgin', 'The voice of Gru in Despicable Me', 'Michael in The Office'], ['Rainn Wilson', 'Ricky Gervais', 'John Krasinski', 'Will Ferrell', 'Jason Bateman']),
      star('Jim Parsons', ['A man in a suit of armor in Garden State (2004)', 'An engineer in Hidden Figures', 'Tells the story in Young Sheldon', 'Sheldon in The Big Bang Theory'], ['Johnny Galecki', 'Simon Helberg', 'Kunal Nayyar', 'Neil Patrick Harris', 'Jon Cryer']),
      star('Neil Patrick Harris', ['A teenage doctor in Doogie Howser, M.D.', 'Count Olaf in A Series of Unfortunate Events', 'Has hosted the Tony Awards four times', 'Barney in How I Met Your Mother'], ['Josh Radnor', 'Jason Segel', 'Jim Parsons', 'John Stamos', 'Zach Braff']),
      star('Will Smith', ['A con man in Six Degrees of Separation (1993)', 'Agent J in Men in Black', 'Was a rapper before he was an actor', 'The Fresh Prince of Bel-Air'], ['Martin Lawrence', 'Alfonso Ribeiro', 'Jamie Foxx', 'Kevin Hart', 'Damon Wayans']),
      star('Rowan Atkinson', ['Not the Nine O’Clock News (1979)', 'The spy Johnny English', 'The voice of Zazu in The Lion King (1994)', 'Mr. Bean'], ['Hugh Laurie', 'John Cleese', 'Ricky Gervais', 'Stephen Fry', 'Eric Idle']),
      star('Sofía Vergara', ['A travel show on Spanish-language TV', 'The title role in Griselda, on Netflix', 'A judge on America’s Got Talent', 'Gloria in Modern Family'], ['Julie Bowen', 'Eva Longoria', 'Salma Hayek', 'Penélope Cruz', 'Sarah Hyland']),
      star('Andy Samberg', ['Made the Digital Shorts on Saturday Night Live', 'A stuntman in Hot Rod (2007)', 'Sings in the comedy group The Lonely Island', 'Jake in Brooklyn Nine-Nine'], ['Jason Sudeikis', 'Seth Meyers', 'Joel McHale', 'Chris Pratt', 'Ben Schwartz']),
      star('Amy Poehler', ['Read the news with Tina Fey on Saturday Night Live', 'Regina’s mother in Mean Girls', 'The voice of Joy in Inside Out', 'Leslie in Parks and Recreation'], ['Kristen Wiig', 'Maya Rudolph', 'Rashida Jones', 'Ellie Kemper', 'Mindy Kaling']),
      star('Julia Louis-Dreyfus', ['Saturday Night Live in the 1980s', 'The neighbor in Christmas Vacation', 'Won six Emmys in a row for Veep', 'Elaine in Seinfeld'], ['Courteney Cox', 'Megan Mullally', 'Helen Hunt', 'Candice Bergen', 'Tina Fey']),
      star('Jerry Seinfeld', ['A small part in the sitcom Benson (1980)', 'The voice of the bee in Bee Movie', 'Drives his guests around in old cars, for coffee', 'Plays a comedian with his own name'], ['Larry David', 'Jason Alexander', 'Ray Romano', 'Michael Richards', 'Tim Allen']),
      star('Kaley Cuoco', ['Bridget in 8 Simple Rules', 'The title role in The Flight Attendant', 'The voice of Harley Quinn in a cartoon series', 'Penny in The Big Bang Theory'], ['Mayim Bialik', 'Christina Applegate', 'Kat Dennings', 'Beth Behrs', 'Zooey Deschanel']),
      star('Tina Fey', ['Weekend Update on Saturday Night Live, first with Jimmy Fallon', 'A math teacher in Mean Girls', 'Wrote Mean Girls, and was SNL’s first female head writer', 'Liz in 30 Rock'], ['Amy Poehler', 'Kristen Wiig', 'Maya Rudolph', 'Sarah Silverman', 'Jane Krakowski']),
      star('Ricky Gervais', ['Sang in the 1980s pop duo Seona Dancing', 'Andy in Extras', 'Has hosted the Golden Globes five times', 'David Brent in The Office'], ['Stephen Merchant', 'Martin Freeman', 'Steve Coogan', 'Rowan Atkinson', 'Simon Pegg']),
      star('Zooey Deschanel', ['Almost Famous (2000)', 'Jovie in Elf', 'Sings in the duo She & Him', 'Jess in New Girl'], ['Kaley Cuoco', 'Anna Kendrick', 'Katy Perry', 'Kat Dennings', 'Cristin Milioti']),
      star('Dilip Joshi', ['A small part in Maine Pyar Kiya (1989)', 'Hum Aapke Hain Koun..!', 'Started out in Gujarati theater', 'Jethalal in Taarak Mehta Ka Ooltah Chashmah'], ['Deven Bhojani', 'Rajeev Mehta', 'Rajpal Yadav', 'Sumeet Raghavan', 'Johnny Lever']),
      star('Ratna Pathak Shah', ['Mandi (1983)', 'The mother in Jaane Tu... Ya Jaane Na', 'Her sister Supriya is a sitcom star too', 'Maya in Sarabhai vs Sarabhai'], ['Supriya Pathak', 'Rupali Ganguly', 'Himani Shivpuri', 'Farida Jalal', 'Reema Lagoo'])
    ],
    lines: [
      which('We were on a break!', 'Friends', 'Ross', ['New Girl', 'How I Met Your Mother', 'Scrubs'], ['Chandler', 'Joey', 'Monica']),
      which('Bazinga!', 'The Big Bang Theory', 'Sheldon', ['The IT Crowd', 'Community', 'Silicon Valley'], ['Howard', 'Raj', 'Leonard']),
      which('No soup for you!', 'Seinfeld', 'The owner of the soup stand', ['Friends', 'Frasier', 'Cheers']),
      which('Did I do that?', 'Family Matters', 'Steve Urkel', ['Home Improvement', 'The Fresh Prince of Bel-Air', 'Saved by the Bell'], ['Carl Winslow', 'Eddie Winslow', 'Laura Winslow']),
      which('Good news, everyone!', 'Futurama', 'Professor Farnsworth', ['The Simpsons', 'Rick and Morty', 'Family Guy'], ['Fry', 'Bender', 'Dr. Zoidberg']),
      which('I have a cunning plan.', 'Blackadder', 'Baldrick', ['Fawlty Towers', 'Only Fools and Horses', 'Mr. Bean'], ['Lord Percy', 'Queenie', 'Lord Melchett']),
      which('Oh my God, they killed Kenny!', 'South Park', 'Stan', ['Family Guy', 'The Simpsons', 'King of the Hill'], ['Wendy', 'Butters', 'Mr. Garrison']),
      which('Lovely jubbly!', 'Only Fools and Horses', 'Del Boy', ['Fawlty Towers', 'Blackadder', 'The IT Crowd'], ['Rodney', 'Grandad', 'Trigger']),
      said('How you doin’?', 'Joey', 'Friends', ['Barney Stinson', 'Chandler', 'Charlie Harper'], ['Seinfeld', 'How I Met Your Mother', 'That ’70s Show']),
      said('That’s what she said.', 'Michael Scott', 'The Office', ['Ron Swanson', 'Jake Peralta', 'Barney Stinson'], ['Parks and Recreation', 'Brooklyn Nine-Nine', '30 Rock']),
      said('D’oh!', 'Homer Simpson', 'The Simpsons', ['Peter Griffin', 'Fred Flintstone', 'Hank Hill']),
      said('You got it, dude!', 'Michelle', 'Full House', ['D.J.', 'Uncle Jesse', 'Kimmy'], ['Family Matters', 'Home Improvement', 'The Brady Bunch']),
      said('That’s so middle class!', 'Maya', 'Sarabhai vs Sarabhai', ['Rosesh', 'Indravadan', 'Sahil'], ['Khichdi', 'Taarak Mehta Ka Ooltah Chashmah', 'Hum Paanch']),
      said('Hey Maa, Mataji!', 'Daya', 'Taarak Mehta Ka Ooltah Chashmah', ['Babita', 'Anjali', 'Madhavi'], ['Khichdi', 'Sarabhai vs Sarabhai', 'Bhabiji Ghar Par Hain!']),
      said('Hello, how are? Khana kha ke jaana, haan!', 'Hansa', 'Khichdi', ['Jayshree', 'Praful', 'Babuji'], ['Sarabhai vs Sarabhai', 'Taarak Mehta Ka Ooltah Chashmah', 'Shrimaan Shrimati']),
      said('Sahi pakde hain!', 'Angoori', 'Bhabiji Ghar Par Hain!', ['Anita', 'Vibhuti Narayan', 'Manmohan Tiwari'], ['Taarak Mehta Ka Ooltah Chashmah', 'Khichdi', 'May I Come In Madam?']),
      ends('It’s gonna be legen… wait for it…', '…dary!', 'Barney', 'How I Met Your Mother', ['…d at last!', '…t by midnight!', '…d of the bar!'], ['Two and a Half Men', 'Friends', 'New Girl']),
      ends('Bears. Beets.', 'Battlestar Galactica.', 'Jim', 'The Office', ['Black belts.', 'Bobbleheads.', 'Bed and breakfast.'], ['Parks and Recreation', 'Community', 'The Big Bang Theory']),
      ends('Have you tried turning it…', '…off and on again?', 'Roy', 'The IT Crowd', ['…upside down?', '…into somebody else’s problem?', '…around to face you?'], ['Silicon Valley', 'The Office', 'The Big Bang Theory']),
      ends('Soft kitty, warm kitty…', '…little ball of fur.', 'Sheldon and Penny', 'The Big Bang Theory', ['…sleeping on the floor.', '…dreaming on the rug.', '…quiet as can be.'], ['Friends', 'Full House', 'Modern Family']),
      ends('Terry loves…', '…yogurt!', 'Terry', 'Brooklyn Nine-Nine', ['…push-ups!', '…paperwork!', '…Mondays!'], ['The Office', 'Superstore', 'Parks and Recreation']),
      ends('Treat…', '…yo’ self!', 'Donna and Tom', 'Parks and Recreation', ['…me right!', '…or trick!', '…for two!'], ['2 Broke Girls', 'New Girl', 'Community']),
      ends('I’m not superstitious, but I am…', '…a little stitious.', 'Michael Scott', 'The Office', ['…very careful.', '…a Capricorn.', '…wearing lucky socks.'], ['Parks and Recreation', '30 Rock', 'Seinfeld']),
      ends('Ew…', '…David!', 'Alexis', 'Schitt’s Creek', ['…Moira!', '…Roland!', '…Stevie!'], ['Arrested Development', 'Modern Family', '2 Broke Girls']),
      ends('When life gives you lemonade…', '…make lemons.', 'Phil Dunphy', 'Modern Family', ['…ask for a straw.', '…open a stand.', '…say thank you.'], ['The Office', 'New Girl', 'Arrested Development']),
      ends('Be curious…', '…not judgmental.', 'Ted Lasso', 'Ted Lasso', ['…not furious.', '…not careless.', '…never certain.'])
    ]
  };

  // ---------- the genres, in the order of the setup screen ----------
  //   labels  what the 5 clues of a star are called. The last one is always the initials
  //   thing   what the movies round guesses, and from what the lines are from: a movie, unless it says something else
  //   land    where the years are from, when they aren't from the first release anywhere, for all movies or by movie: Ghajini was a Tamil film before the Hindi one. The year question then says so
  //   characters   the stars are characters and not actors
  //   plain   the choices in the dialogue round have no year behind the name
  const labels = role => ['Early role', 'Another role', 'Good to know', role, 'Initials'];
  const GENRES = [
    {id:'marvel', name:'Marvel', icon:'🦸', col:'#d62828', blurb:'From Iron Man to Deadpool', labels:labels('Marvel role'), pack:MARVEL},
    {id:'dc', name:'DC', icon:'🦇', col:'#1f4fd8', blurb:'From Gotham to Metropolis', labels:labels('DC role'), pack:DC},
    {id:'bollywood', name:'Bollywood', icon:'💃', col:'#c2185b', blurb:'From Sholay to Jawan', labels:['Early film', 'Another film', 'Good to know', 'Famous role', 'Initials'], land:{'Ghajini':'Hindi'}, pack:BOLLYWOOD},
    {id:'hollywood', name:'Hollywood', icon:'🎬', col:'#b8620b', blurb:'From Casablanca to Barbie', labels:labels('Famous role'), pack:HOLLYWOOD},
    {id:'anime', name:'Anime', icon:'🐉', col:'#6a35b8', blurb:'From Totoro to Demon Slayer', labels:['Power or weapon', 'Home', 'Friends and rivals', 'Trademark', 'Initials'], from:'anime', land:'Japan', characters:true, plain:true, pack:ANIME},
    {id:'sitcoms', name:'Sitcoms', icon:'🛋️', col:'#0f8a5f', blurb:'From Mr. Bean to Ted Lasso', labels:labels('Sitcom role'), thing:'show', from:'show', plain:true, pack:SITCOMS}
  ];

  // ---------- what the page gets for a question ----------
  //   key    its own name, to remember that it was played
  //   about  the movie or star it is about: a round has each one only once
  //   type   the label above the clue
  //   clue   the clue, or the 5 clues of a star
  //   pick   the right button, and o the wrong ones
  //   a, sub the answer as the screen shows it, and the small line below it
  //   ask, ba, bo   the bonus question, its right button and the wrong ones (bo is empty for a year: years() makes those)
  const TYPES = {emoji:'Emoji clue', plot:'3-word plot', place:'Place and year', said:'Who said it?', ends:'Finish the line'};
  const quoted = s => '“'+s+'”', bare = s => s.replace(/ \([^)]*\)$/, '');     // bare: 'Superman (1978)' and 'Usagi Tsukino (Sailor Moon)' without the brackets
  const initials = name => bare(name).replace(/ Jr\.$/, '').split(/[ -]/).map(w=>w[0]+'.').join(' ');
  const build = ({pack, ...g}) => {
    const {thing='movie', from='movie', land='', id} = g, year = film => pack.films[film], where = film => typeof land==='string' ? land : land[film];
    const label = film => g.plain || film!==bare(film) ? film : film+' ('+year(film)+')';
    const movie = q => ({kind:q.kind, key:id+':'+q.clue, about:q.film, type:TYPES[q.kind], clue:q.clue, pick:bare(q.film), o:q.o.map(bare), a:bare(q.film), sub:String(year(q.film)),
      ...(q.kind==='place' ? {} : {ask:thing==='show' ? 'Which year did it start?' : `Which year did it come out${where(q.film)?' in '+where(q.film):''}?`, ba:String(year(q.film)), bo:[]})});
    const person = q => ({kind:q.kind, key:id+':'+q.name, about:q.name, type:'', clue:[...q.clues, initials(q.name)], pick:bare(q.name), o:q.o, a:q.name, sub:''});
    const line = q => ({kind:q.kind, key:id+':'+q.clue, about:q.film, type:TYPES[q.kind] || 'Which '+from+'?', clue:quoted(q.clue),
      ...(q.kind==='which' ? {pick:label(q.film), o:q.o.map(label), a:label(q.film), sub:q.who, ...(q.b ? {ask:'Who says it?', ba:q.who, bo:q.b} : {})}
        : {...(q.kind==='said' ? {pick:q.who, o:q.o, a:q.who, sub:label(q.film)} : {pick:quoted(q.end), o:q.o.map(quoted), a:quoted(q.end), sub:[...new Set([q.who, label(q.film)])].join(' · ')}),
          ...(q.b ? {ask:'Where is it from?', ba:label(q.film), bo:q.b.map(label)} : {})})});
    return {thing, from, ...g, movie:pack.movies.map(movie), star:pack.stars.map(person), dialogue:pack.lines.map(line)};
  };

  // ---------- picking the questions of a round ----------
  const COUNT = {movie:10, star:8, dialogue:10};
  const take = (left,n,weight) => { const out=[]; while (out.length<n && left.length) { const w=left.map(q=>weight(q,out)+Math.random()); out.push(left.splice(w.indexOf(Math.min(...w)),1)[0]); } return out; };
  const kinds = (q,out) => out.filter(o=>o.kind===q.kind).length;              // so that emoji, plots and places take turns
  // seen: the keys of the questions this browser has had, the latest at the end. New ones come first. After that it's better not to have two about the same movie,
  // then to take the ones from longest ago, and then to mix the kinds. The answer is a list of places in genre[round]
  const draw = (genre,round,seen=[]) => {
    const list = genre[round], before = q => seen.indexOf(q.key);
    const mine = take([...list], COUNT[round], (q,out)=>(before(q)<0 ? 0 : 1e8+before(q)*10)+out.filter(o=>o.about===q.about).length*1e5+kinds(q,out));
    return take(mine, mine.length, kinds).map(q=>list.indexOf(q));
  };
  const years = y => { const from = Math.min(+y-Math.floor(Math.random()*4), new Date().getFullYear()-3); return [0,1,2,3].map(i=>String(from+i)); };   // 4 years in a row with the right one among them, and none in the future

  return {GENRES:GENRES.map(build), COUNT, draw, years};
})();
if (typeof module!=='undefined') module.exports = CINE;                        // for the tests, in Node
