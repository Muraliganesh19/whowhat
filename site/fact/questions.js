// The statements for Fact or Fake, and how a game picks from them. To add one, add a line: is it a FACT or a FAKE,
// what players read, and the line shown once everyone has picked. The page loads this as a plain script, and the tests load it in Node.
const FACTS = (() => {
  const FACT=1, FAKE=0;

  const EASY = {                                                               // simple and fun, 1 point each
    'Animals': [
      [FACT, 'A garden snail has thousands of teeth.', 'They’re tiny, and they sit in rows on a kind of tongue.'],
      [FAKE, 'Goldfish forget everything after about three seconds.', 'They remember things for months, and you can even teach them tricks.'],
      [FAKE, 'Penguins live at the North Pole.', 'Nearly all wild penguins live south of the equator. It’s polar bears that live up in the Arctic.'],
      [FACT, 'A group of flamingos is called a flamboyance.', 'Crows were not so lucky. A group of them is called a murder.'],
      [FAKE, 'Bats are blind.', 'Bats can see. Many also use echoes to find their way in the dark.'],
      [FACT, 'Wombats do cube-shaped poo.', 'Cubes may stay put on rocks and logs, where wombats leave them as smelly messages.'],
      [FAKE, 'Bulls get angry when they see the color red.', 'They can’t tell red from green. It’s the waving cape that sets them off.'],
      [FACT, 'Butterflies taste with their feet.', 'Landing on a leaf tells them if it’s good food for their caterpillars.'],
      [FAKE, 'Camels keep water in their humps.', 'The humps are full of fat, which they live on when there’s nothing to eat.'],
      [FACT, 'A cockroach can live for days without its head.', 'It breathes through little holes in its body. But it can’t eat or drink, so in the end it dies.'],
      [FAKE, 'Dogs sweat through their tongues.', 'They pant to cool down. Their sweat comes out of their paws.'],
      [FACT, 'Under its white fur, a polar bear has black skin.', 'The fur isn’t really white either. Each hair is see-through.'],
      [FAKE, 'Ostriches hide their heads in the sand when they’re scared.', 'They lie down flat, so from far away it only looks that way.'],
      [FACT, 'Some turtles can breathe through their bottoms.', 'It lets them stay underwater for longer.'],
      [FACT, 'A hippo can run faster than most people.', 'They look slow, but on land they can reach about 30 km/h.'],
      [FACT, 'A newborn kangaroo is smaller than your thumb.', 'It’s about the size of a jelly bean, and does the rest of its growing in the pouch.'],
      [FAKE, 'An owl can spin its head in a full circle.', 'It can turn it about three quarters of the way, which is still pretty creepy.'],
      [FAKE, 'Koalas are bears.', 'They carry their babies in a pouch, like kangaroos do.']
    ],
    'Food': [
      [FACT, 'Honey in a sealed jar almost never goes bad.', 'There’s so little water in it that germs can’t grow.'],
      [FAKE, 'Eating lots of carrots lets you see in the dark.', 'They only help if you lack vitamin A. Britain spread the carrot story in World War 2.'],
      [FACT, 'Peanuts grow under the ground.', 'They’re closer to peas than to nuts.'],
      [FACT, 'Apples float in water.', 'About a quarter of an apple is air.'],
      [FAKE, 'Pineapples grow on trees.', 'Each one grows in the middle of a spiky plant, close to the ground.'],
      [FAKE, 'The holes in Swiss cheese are cut by a machine.', 'Bubbles of gas make them while the cheese ripens.'],
      [FACT, 'Vanilla comes from an orchid.', 'The pods are the fruit of a climbing orchid from Mexico.'],
      [FACT, 'The sandwich is named after a person.', 'It was the Earl of Sandwich, in England, more than 250 years ago.'],
      [FACT, 'Cocoa beans were once used as money.', 'The Aztecs and the Maya went shopping with them.'],
      [FACT, 'In Japan, you can buy square watermelons.', 'They grow inside boxes. They cost a lot, and they’re mostly for show.'],
      [FAKE, 'A fresh egg floats in water.', 'A fresh egg sinks. An old one floats, because air has leaked in.'],
      [FACT, 'The Popsicle’s inventor said he made the first one by accident when he was a kid.', 'His story: Frank Epperson left a drink with a stick in it outside on a cold night, and it froze.'],
      [FAKE, 'Fortune cookies were invented in China.', 'They started out in Japan and became famous in California.'],
      [FACT, 'The Indian cheese paneer doesn’t melt when you fry it.', 'It’s set with lemon juice or vinegar, so it keeps its shape when it’s hot.'],
      [FAKE, 'Chilies first grew in India.', 'They come from the Americas. Portuguese ships brought them to India about 500 years ago.'],
      [FACT, 'Popcorn pops because there’s water inside it.', 'Each kernel holds a tiny drop. It turns to steam, and bang!']
    ],
    'Space': [
      [FAKE, 'You can see the Great Wall of China from the Moon.', 'It’s far too thin. Even from a spaceship close to Earth, it’s very hard to spot.'],
      [FACT, 'More than a million Earths would fit inside the Sun.', 'About 1.3 million of them, if you squashed them in.'],
      [FAKE, 'The Moon makes its own light, just like the Sun.', 'It’s a big dull rock, lit up by the Sun.'],
      [FACT, 'Nobody could hear you shout in empty space.', 'Sound needs air or something else to travel through, and space is almost empty.'],
      [FAKE, 'Mars is red because it’s so hot.', 'It’s red because of rust, and it’s much colder than Earth.'],
      [FACT, 'Footprints on the Moon can last for thousands of years.', 'There’s no wind or rain to wipe them away.'],
      [FACT, 'Astronauts get taller in space.', 'Their spines stretch by a few centimeters, then shrink back once they’re home.'],
      [FAKE, 'A shooting star is a star that is falling.', 'It’s a bit of space rock or dust, burning up in the air high above us.'],
      [FACT, 'Jupiter has a storm that’s about as wide as the whole Earth.', 'It’s called the Great Red Spot, and it has been going for well over 100 years.'],
      [FACT, 'There’s a car flying around in space.', 'SpaceX sent up a red sports car in 2018, with a dummy in a spacesuit at the wheel.'],
      [FAKE, 'Pluto is one of the eight planets.', 'It has been called a dwarf planet since 2006.'],
      [FACT, 'Astronauts say space smells a bit like burnt steak.', 'The smell sticks to their suits after a spacewalk.'],
      [FAKE, 'People have walked on Mars.', 'Only robots have been there so far.'],
      [FACT, 'You would weigh less on the Moon.', 'About a sixth of what you weigh here, so you could jump really high.'],
      [FAKE, 'The Sun is the biggest star there is.', 'It’s a middling one. Some stars are hundreds of times wider.'],
      [FAKE, 'Saturn has rings, but no other planet does.', 'Jupiter, Uranus and Neptune have them too. Saturn’s are just the easiest to see.']
    ],
    'Your body': [
      [FAKE, 'People only use about 10% of their brains.', 'You use all of it, even when you’re asleep.'],
      [FACT, 'You’re taller in the morning than at night.', 'By about a centimeter. Standing and sitting all day squashes your spine.'],
      [FAKE, 'Cracking your knuckles gives you arthritis.', 'The pop is just gas in the joint. It annoys people, but that’s all.'],
      [FACT, 'Babies have more bones than grown-ups.', 'They’re born with nearly 300. Some join together, and you end up with 206.'],
      [FAKE, 'Hair grows back thicker after you shave it.', 'It only feels that way, because the ends are blunt.'],
      [FAKE, 'Your heart stops when you sneeze.', 'It keeps going. The beat may just change for a moment.'],
      [FACT, 'Your fingernails grow faster than your toenails.', 'About twice as fast.'],
      [FAKE, 'The blood inside your body is blue.', 'It’s always red. Your veins only look blue through your skin.'],
      [FACT, 'The smallest bone in your body is in your ear.', 'It’s called the stirrup, and it’s about 3 millimeters long.'],
      [FACT, 'Your tongue has its own print, a bit like your fingers do.', 'Scientists think no two are the same.'],
      [FAKE, 'You swallow about eight spiders a year in your sleep.', 'Spiders stay well away from big, warm, snoring things.'],
      [FAKE, 'Going outside with wet hair gives you a cold.', 'Colds come from viruses, not wet hair. Sorry, Mom.'],
      [FACT, 'Your ears get bigger as you get older.', 'Only by about 2 millimeters every ten years.'],
      [FACT, 'The inside of your stomach gets a new surface every few days.', 'New cells and a coat of slime keep your stomach from digesting itself.'],
      [FAKE, 'Chewing gum stays inside you for seven years if you swallow it.', 'It goes through you like any other food you can’t digest.'],
      [FACT, 'There’s enough iron in a grown-up to make a small nail.', 'About 3 or 4 grams of it, and most is in their blood.'],
      [FACT, 'You can’t make yourself giggle by tickling yourself.', 'Your brain knows what’s coming, which spoils the surprise.']
    ],
    'Places': [
      [FACT, 'The Eiffel Tower gets taller in summer.', 'Metal grows a little when it’s hot. In winter, the tower shrinks back again.'],
      [FAKE, 'Greenland has more grass than ice.', 'Most of it is covered in ice. Iceland is the greener one.'],
      [FAKE, 'A king and queen once lived in the Taj Mahal.', 'It’s a tomb. Shah Jahan built it for his wife, Mumtaz Mahal.'],
      [FACT, 'There’s a village called Hell, and it freezes over.', 'It’s in Norway, where winters are cold and snowy.'],
      [FACT, 'You can ski in Dubai.', 'There’s an indoor slope with real snow, inside a shopping mall.'],
      [FACT, 'It’s easy to float in the Dead Sea.', 'It’s nearly ten times as salty as the ocean, so it holds you up.'],
      [FAKE, 'Sydney is the capital of Australia.', 'It’s Canberra. It was picked because Sydney and Melbourne both wanted the job.'],
      [FAKE, 'Africa is one big country.', 'It’s a continent with more than 50 countries.'],
      [FACT, 'There’s a whole country inside the city of Rome.', 'It’s Vatican City, and you could walk all the way around it in an hour.'],
      [FAKE, 'It never snows in Africa.', 'It snows on the high mountains. You can even go skiing there.'],
      [FACT, 'There are thought to be more kangaroos than people in Australia.', 'The numbers go up and down, but it’s usually millions more.'],
      [FAKE, 'Mount Everest is in India.', 'It’s on the border of Nepal and China.'],
      [FACT, 'India has more people than any other country.', 'It passed China in 2023.'],
      [FACT, 'There are places where the Sun shines at midnight.', 'Near the North and South Poles, it doesn’t set for weeks in summer.'],
      [FAKE, 'The Leaning Tower of Pisa was built leaning on purpose.', 'The ground was too soft, and it began to tilt while they were still building it.'],
      [FAKE, 'The Statue of Liberty has always been green.', 'It was shiny brown copper. Years of weather turned it green.']
    ],
    'Everyday life': [
      [FAKE, 'Lightning never strikes the same place twice.', 'Tall buildings get hit again and again, sometimes 20 times in a year.'],
      [FACT, 'Bubble wrap was first meant to be wallpaper.', 'Nobody wanted it on their walls, but it turned out to be great for packing.'],
      [FACT, 'The first computer mouse was made of wood.', 'It was a little wooden box with two wheels and one button.'],
      [FAKE, 'Pencils have real lead inside them.', 'It’s graphite mixed with clay. People once thought graphite was a kind of lead.'],
      [FACT, 'The dot over the letter i has a name.', 'It’s called a tittle.'],
      [FACT, 'LEGO makes more tires each year than any car tire company.', 'Hundreds of millions of them. They’re just very small.'],
      [FAKE, 'Nobody can fold a piece of paper in half more than seven times.', 'An American student folded a very long piece 12 times.'],
      [FACT, 'Barbie has a last name.', 'Her full name is Barbara Millicent Roberts.'],
      [FACT, 'Play-Doh was first sold for cleaning wallpaper.', 'Then a teacher let her class play with it.'],
      [FAKE, 'Umbrellas were invented to keep off the rain.', 'They were first used for shade. Even the word comes from “umbra,” which is Latin for shade.'],
      [FAKE, 'Coca-Cola used to be green.', 'The drink was always brown. It was the glass bottles that were green.'],
      [FAKE, 'A coin dropped from a skyscraper could kill someone.', 'Air slows it down. It would sting a bit, and that’s all.'],
      [FACT, 'Google was first called BackRub.', 'Luckily, they changed it in 1997.'],
      [FAKE, 'The best way to dry a wet phone is in a bag of rice.', 'Apple says not to. Tiny bits of rice can get inside and make things worse.'],
      [FAKE, 'A plane’s black box is black.', 'It’s bright orange, so it’s easier to find.'],
      [FACT, 'Sticky notes use a glue that came out wrong.', 'A scientist wanted a very strong glue and got a weak one. It found a job years later.'],
      [FACT, 'Some pen caps have a hole so you can still breathe if one gets stuck in your throat.', 'Air can get through the hole while help is on the way.'],
      [FAKE, 'Water always drains the other way around in Australia.', 'The Earth’s spin is far too gentle for that. It’s the shape of the sink that matters.']
    ],
    'Games': [
      [FACT, 'Chess began in India.', 'It grew out of a game called chaturanga, about 1,500 years ago.'],
      [FACT, 'Someone has played golf on the Moon.', 'Astronaut Alan Shepard hit two balls there in 1971.'],
      [FAKE, 'Olympic gold medals are solid gold.', 'They’re mostly silver, with a thin coat of gold.'],
      [FACT, 'Basketball was first played with fruit baskets.', 'They were peach baskets, and someone had to climb up to get the ball back.'],
      [FACT, 'Tug of war used to be an Olympic sport.', 'It was part of the Games from 1900 to 1920.'],
      [FACT, 'Snakes and Ladders comes from India.', 'The ladders were good deeds and the snakes were bad ones.'],
      [FACT, 'Tennis balls used to be white.', 'They went yellow in the 1970s, because that’s easier to see on TV.'],
      [FAKE, 'Cricket has more fans around the world than any other sport.', 'Football (soccer) has more. Cricket usually comes second.'],
      [FAKE, 'A marathon is exactly 40 kilometers long.', 'It’s 42.195 kilometers. The last bit hurts the most.'],
      [FAKE, 'India won the very first men’s cricket World Cup.', 'West Indies won it in 1975. India’s first win came in 1983.'],
      [FAKE, 'The five Olympic rings stand for the five oceans.', 'They stand for the five parts of the world that take part.'],
      [FACT, 'In standard kabaddi, a tag game, attackers have to keep saying “kabaddi.”', 'It proves they’re doing it all in one breath. Punjab’s circle style skips the chant.'],
      [FAKE, 'Football (soccer) has had red and yellow cards from the start.', 'Soccer’s rules go back to 1863. The cards only came in at the 1970 World Cup.'],
      [FACT, 'The man who invented the Rubik’s Cube took about a month to solve it.', 'Ernő Rubik taught design in Hungary, and he had no instructions to look at.'],
      [FACT, 'Opposite sides of normal dice always add up to seven.', 'Go on, check one.'],
      [FACT, 'In tennis, “love” means zero.', 'So “love all” means nobody has any points yet.'],
      [FAKE, 'A cricket ball is hollow, just like a tennis ball.', 'It’s cork wrapped in string, inside a leather cover.']
    ],
    'Show time': [
      [FACT, 'Mickey Mouse was nearly called Mortimer.', 'Walt Disney’s wife, Lillian, talked him into Mickey.'],
      [FACT, 'Simba is the Swahili word for lion.', 'So the hero of The Lion King is a lion called Lion.'],
      [FACT, 'Toy Story was the first full-length computer-animated film.', 'It came out in 1995.'],
      [FACT, 'India makes more films every year than the USA.', 'They’re made in more than 20 languages. Bollywood is only one part of it.'],
      [FAKE, 'A piano has more black keys than white keys.', 'A full one has 52 white keys and 36 black ones.'],
      [FACT, 'You can’t see any eyebrows on the Mona Lisa.', 'She may have had some once. They seem to have faded or been cleaned off.'],
      [FAKE, 'Batman has superpowers.', 'He just has money, gadgets and a lot of practice.'],
      [FACT, 'Beethoven kept writing music after he went deaf.', 'He could hear almost nothing when he wrote his famous Ninth Symphony.'],
      [FAKE, 'Spider-Man comes from DC Comics, just like Batman.', 'He belongs to Marvel. Batman and Superman are DC.'],
      [FACT, 'In Tom and Jerry, Tom was first called Jasper.', 'That was in the very first cartoon, in 1940.'],
      [FAKE, 'Nemo in Finding Nemo is a goldfish.', 'He’s a clownfish, and his dad crosses the ocean to find him.'],
      [FAKE, 'The rat in Ratatouille is called Ratatouille.', 'He’s called Remy. Ratatouille is the dish he cooks.'],
      [FACT, 'Violin bows are strung with horsehair.', 'It comes from the tail, and one bow needs about 150 hairs.'],
      [FAKE, 'A normal guitar has eight strings.', 'It has six. Most bass guitars have four.'],
      [FAKE, 'Harry Potter sleeps in the attic at his aunt and uncle’s house.', 'He starts out in the cupboard under the stairs. Later he gets Dudley’s spare bedroom.'],
      [FAKE, 'Pikachu is a rabbit.', 'It’s the Mouse Pokémon. It just has very long ears.']
    ]
  };

  const HARD = {                                                               // harder, 2 points each, and told by a character
    'Scientist': [
      [FACT, 'Bananas are slightly radioactive.', 'It comes from the potassium in them. It’s far too little to hurt you.'],
      [FAKE, 'Glass is a liquid that flows very slowly.', 'It’s a solid. Old windows are uneven because of how they were made.'],
      [FACT, 'Venus takes longer to spin around once than to go around the Sun.', 'One spin takes 243 Earth days. One trip around the Sun takes 225.'],
      [FAKE, 'Water boils at 100 °C on top of Mount Everest too.', 'It boils at about 70 °C up there, because the air is so thin.'],
      [FACT, 'Sound travels faster through water than through air.', 'More than four times faster.'],
      [FAKE, 'Diamonds are made from squashed coal.', 'They form much deeper down, and most are older than the plants that coal is made of.'],
      [FACT, 'Your body gives off a faint glow.', 'It’s real light, but about 1,000 times too weak for your eyes to see.'],
      [FACT, 'Lightning is hotter than the surface of the Sun.', 'About five times hotter.'],
      [FAKE, 'There is no gravity on the International Space Station.', 'There’s about 90% as much as down here. Astronauts float because they’re falling around the Earth.'],
      [FACT, 'The Earth is closest to the Sun in January.', 'Seasons come from the tilt of the Earth, not from how far away the Sun is.'],
      [FACT, 'A giraffe has the same number of neck bones as you.', 'Both of you have seven. The giraffe’s are just a lot longer.'],
      [FAKE, 'Mercury is the hottest planet, because it’s closest to the Sun.', 'Venus is hotter. Its thick air traps the heat.'],
      [FACT, 'Helium was found on the Sun before it was found on Earth.', 'It was spotted in sunlight in 1868, and it’s named after the Greek word for the Sun.'],
      [FAKE, 'There’s more oxygen than any other gas in the air you breathe.', 'About 78% is nitrogen. Only about 21% is oxygen.'],
      [FAKE, 'People have just five senses.', 'Besides the famous five, you also feel balance, heat, pain, and where your arms and legs are.'],
      [FAKE, 'Each part of your tongue can taste only one kind of flavor.', 'Every part can taste sweet, salty, sour and bitter. The famous tongue map is wrong.'],
      [FACT, 'A fluffy white cloud can weigh more than 50 elephants.', 'A typical one holds about 500 metric tons of water. That’s about 100 elephants.'],
      [FACT, 'To a scientist, a banana is a berry but a strawberry isn’t.', 'Grapes and tomatoes count as berries too.'],
      [FACT, 'Saturn is less dense than water.', 'It would float, if you could find a big enough bath.']
    ],
    'Expert': [
      [FACT, 'There were sharks before there were trees.', 'Sharks go back more than 400 million years. The first trees came a bit later.'],
      [FAKE, 'The most venomous spider in the world is the daddy longlegs.', 'That’s a myth. Its venom is weak, and it doesn’t harm people.'],
      [FACT, 'Scotland’s national animal is the unicorn.', 'It has been a royal symbol there for hundreds of years.'],
      [FAKE, 'Cutting an earthworm in half is a sure way to get two worms.', 'The tail end usually dies. If it’s lucky, the head end lives and grows a new tail.'],
      [FACT, 'QR codes were invented to keep track of car parts.', 'A Japanese company came up with them in 1994.'],
      [FACT, 'Nintendo is more than 100 years old.', 'It started out in Japan in the 1800s, making playing cards.'],
      [FACT, 'Bluetooth is named after a Viking king.', 'Harald Bluetooth brought tribes together. Bluetooth does the same for gadgets.'],
      [FACT, 'A cow has just one stomach.', 'It’s one stomach with four parts, which is why people say cows have four.'],
      [FAKE, 'Hippo milk is pink.', 'It’s white. Hippos do ooze a red liquid, but that’s their sunscreen.'],
      [FACT, 'A crocodile can’t stick its tongue out.', 'It’s held down along the bottom of the mouth.'],
      [FAKE, 'A chameleon can change color to match any background.', 'They mostly do it to show their mood, or to warm up and cool down.'],
      [FAKE, 'Dogs see the world in black and white.', 'They see blue and yellow. Red and green look alike to them.'],
      [FAKE, 'If you touch a baby bird, its mother will abandon it.', 'Birds don’t give up on their chicks that easily.'],
      [FACT, 'The plastic tip of a shoelace has a name: the aglet.', 'It comes from an old French word for needle.'],
      [FACT, 'The man who designed the Pringles can had some of his ashes buried in one.', 'His children picked up the can on the way to the funeral.'],
      [FACT, 'No professional sumo wrestler in Japan is allowed to drive.', 'The rule came in after a wrestler’s car crash.'],
      [FAKE, 'Elephants are the only animals with four knees.', 'They have two knees and two elbows, like other four-legged animals.'],
      [FAKE, 'The little moths flying around your closet chew holes in your sweaters.', 'Grown-up clothes moths don’t eat at all. It’s their hungry caterpillars that chew the holes.'],
      [FAKE, 'Every kind of shark has to keep swimming or it will die.', 'Some, like nurse sharks, spend most of the day resting on the sea floor.'],
      [FAKE, 'Most cats with black, white and orange fur are male.', 'Nearly all of them are female. It’s in their genes.']
    ],
    'Critic': [
      [FAKE, 'Darth Vader says “Luke, I am your father.”', 'He says “No, I am your father.” Nearly everyone gets it wrong.'],
      [FAKE, 'In the book, Frankenstein is the name of the monster.', 'Frankenstein is the scientist. The monster never gets a name.'],
      [FACT, 'The T. rex roar in Jurassic Park was partly a baby elephant.', 'They mixed it with a tiger and an alligator.'],
      [FACT, 'When Mario first appeared, in Donkey Kong, he was called Jumpman.', 'That was in 1981. He was a carpenter back then, not a plumber.'],
      [FACT, 'The first known “nerd” in print is a creature in a Dr. Seuss book.', 'It’s in If I Ran the Zoo, from 1950.'],
      [FACT, 'In the original books, Sherlock Holmes never says “Elementary, my dear Watson.”', 'He says “Elementary” and “my dear Watson,” but never in one go.'],
      [FACT, 'The Olympics used to give medals for painting and music.', 'From 1912 to 1948, art was part of the Games.'],
      [FACT, 'The Mona Lisa was once stolen.', 'A man who used to work at the Louvre walked out with it in 1911. It was gone for two years.'],
      [FAKE, 'The seeds are the hottest part of a chili.', 'It’s the pale part that holds the seeds.'],
      [FACT, 'The word “balcony” never appears in Romeo and Juliet.', 'Shakespeare only ever mentions a window.'],
      [FACT, 'In a famous black-and-white film, the blood was really chocolate syrup.', 'It was Psycho, from 1960. Nobody could tell.'],
      [FAKE, 'Michelangelo painted the Sistine Chapel ceiling lying on his back.', 'He did it standing up, and wrote a poem complaining about his neck.'],
      [FACT, 'The samosa came to India from Persia and the Middle East.', 'It arrived hundreds of years ago. The potato filling came much later.'],
      [FACT, 'Winnie-the-Pooh was named after a real bear.', 'Winnie lived at London Zoo, and the writer’s son loved to visit her.'],
      [FACT, 'The film Sholay ran for five years at one Mumbai cinema.', 'It was at the Minerva, from 1975 to 1980.'],
      [FACT, 'Hundreds of films use the very same scream.', 'It’s called the Wilhelm scream. Listen for it in Star Wars.'],
      [FACT, 'Coffee beans are the seeds of a small red fruit.', 'It’s called a coffee cherry. They aren’t really beans at all.'],
      [FAKE, 'The Little Mermaid marries the prince in the original story.', 'He marries someone else, and she turns into sea foam.'],
      [FACT, 'None of the Beatles could read sheet music.', 'They worked their songs out by ear.'],
      [FAKE, 'The famous statue of David was carved by Leonardo da Vinci.', 'That was Michelangelo. The two of them couldn’t stand each other.'],
      [FAKE, 'Shakespeare wrote his plays in Old English.', 'It’s Early Modern English. Real Old English looks like another language.'],
      [FAKE, 'The Wizard of Oz was the first film made in color.', 'There were color films more than 30 years before it.'],
      [FAKE, 'The Scream was painted by Vincent van Gogh.', 'That was Edvard Munch, from Norway. He made several versions of it.'],
      [FAKE, 'The queen in Disney’s 1937 Snow White says “Mirror, mirror on the wall.”', 'She says “Magic mirror on the wall.”']
    ],
    'Historian': [
      [FACT, 'Cleopatra lived closer in time to the Moon landing than to the building of the Great Pyramid.', 'The pyramid was about 2,500 years old when she was born. The Moon landing was about 2,000 years later.'],
      [FAKE, 'Napoleon was very short for his time.', 'He was about average. French inches were longer than English ones, which confused people.'],
      [FAKE, 'Vikings wore helmets with horns into battle.', 'A costume designer gave them horns for an opera in the 1870s.'],
      [FACT, 'London had a traffic light back when horses still pulled the traffic.', 'It went up in 1868, with gas lamps for the night. A few weeks later, it blew up.'],
      [FACT, 'The shortest war in history lasted less than an hour.', 'It was Britain against Zanzibar, in 1896. It took about 40 minutes.'],
      [FACT, 'Oxford University is older than the Aztec Empire.', 'People were teaching there by 1096. The Aztecs founded their capital in 1325.'],
      [FACT, 'The tin can was invented over 40 years before the can opener.', 'Until then, people used a hammer and chisel.'],
      [FAKE, 'Marie Antoinette was the first to say “Let them eat cake.”', 'The line is in a book written when she was a child, and there’s no proof she ever said it.'],
      [FACT, 'The inventor of the telephone wanted people to answer it with “Ahoy!”', 'Alexander Graham Bell never got used to “Hello.”'],
      [FAKE, 'Albert Einstein failed math at school.', 'He was brilliant at it, and had learned calculus by the age of 15.'],
      [FAKE, 'Before Columbus, most educated people thought the Earth was flat.', 'The ancient Greeks had worked out that it’s round long before that.'],
      [FACT, 'The rules for using zero as a number were first written down in India.', 'Brahmagupta did it in the year 628.'],
      [FACT, 'The ancient Romans washed their clothes with pee.', 'It turns into ammonia, which gets stains out.'],
      [FAKE, 'The very first light bulb was made by Thomas Edison.', 'Others got there before him. His was one of the first that lasted long enough to sell.'],
      [FAKE, 'Every gladiator fight ended with someone dying.', 'Training a gladiator cost a lot, so most losers lived to fight again.'],
      [FACT, 'The first thing sold with today’s kind of barcode was chewing gum.', 'It was a pack of Wrigley’s, in Ohio, in 1974.'],
      [FAKE, 'The Hundred Years’ War was over in less than 100 years.', 'It took 116 years, on and off.']
    ],
    'Explorer': [
      [FACT, 'Counting its lands overseas, France has more time zones than Russia.', 'France has 12. Russia has 11, even though it’s so wide.'],
      [FACT, 'The biggest desert in the world is covered in ice.', 'It’s Antarctica. A desert is any place with very little rain or snow.'],
      [FAKE, 'The equator runs through India.', 'All of India is north of it.'],
      [FACT, 'From bottom to top, Mauna Kea in Hawaii is taller than Mount Everest.', 'More than half of it is under the sea.'],
      [FACT, 'Canada has more lakes than any other country.', 'There are hundreds of thousands of them.'],
      [FACT, 'The city of Istanbul is on two continents.', 'One side is in Europe and the other is in Asia.'],
      [FACT, 'There’s a cash machine in Antarctica.', 'It’s at McMurdo Station, an American research base.'],
      [FACT, 'The River Nile flows from south to north.', 'On a map, it looks like it’s going uphill.'],
      [FACT, 'South Africa has three capital cities.', 'Pretoria, Cape Town and Bloemfontein share the job.'],
      [FAKE, 'The Great Wall of China is one long wall.', 'It’s lots of walls, built by different rulers over about 2,000 years.'],
      [FACT, 'At one spot in the ocean, the closest people are sometimes astronauts.', 'It’s called Point Nemo. Space stations fly closer to it than the nearest land.'],
      [FACT, 'Mount Everest is still growing.', 'It rises by up to 2 millimeters a year. That’s about as thick as a coin.'],
      [FACT, 'Australia is wider than the Moon.', 'Australia is about 4,000 km across. The Moon is about 3,500.'],
      [FAKE, 'No part of India is farther south than Kanyakumari.', 'It’s the tip of the mainland. Indira Point, on Great Nicobar Island, is farther south.'],
      [FAKE, 'Big Ben is the official name of London’s famous clock tower.', 'Big Ben is the bell inside. The tower is called Elizabeth Tower.'],
      [FAKE, 'Africa and Greenland are about the same size.', 'Africa is about 14 times bigger. Flat maps stretch places near the poles.'],
      [FAKE, 'There’s land under the ice at the North Pole.', 'It’s just frozen sea. The South Pole is the one with land under it.'],
      [FAKE, 'Egypt has more pyramids than any other country.', 'Sudan has more. They’re just smaller and steeper.'],
      [FAKE, 'The Himalayas are the longest mountain range on land.', 'They’re the highest. The Andes are the longest, at about 7,000 km.'],
      [FAKE, 'The capital of Nigeria is Lagos.', 'It used to be. Since 1991, it has been Abuja.']
    ]
  };

  const list = (from,pts) => Object.entries(from).flatMap(([who,rows]) => rows.map(([a,t,why]) => ({t, a, why, who, pts})));
  const ALL = [...list(EASY,1), ...list(HARD,2)];

  // One more statement, hard or easy and true or not as asked: one this device hasn't had if there is any, otherwise the one it had
  // longest ago, and from a topic the game hasn't used much. seen: the texts it has had, oldest first.
  function pick(hard, a, used, seen){
    return ALL.filter(x => (x.pts>1)===hard && x.a===a && !used.some(y=>y.t===x.t))
      .map(x => ({x, had:seen.indexOf(x.t), same:used.filter(y=>y.who===x.who).length, luck:Math.random()}))
      .sort((p,q) => p.had-q.had || p.same-q.same || p.luck-q.luck)[0].x;
  }
  // The statements for a game of n. Mixed games are about a third hard ones, spread out so that the last question is always hard.
  // Each is a fact or a fake by the toss of a coin, so that counting them gives nothing away. Only a very lopsided game is tossed again.
  function make(n, level, seen=[]){
    const hard = level==='easy' ? 0 : level==='hard' ? n : Math.round(n*.3), at=new Set(Array.from({length:hard},(_,i)=>Math.round((i+1)*n/hard)-1)), out=[];
    let kinds, facts;
    do { kinds=Array.from({length:n},()=>Math.random()<.5?FACT:FAKE); facts=kinds.filter(a=>a===FACT).length; } while (facts<n*.2 || facts>n*.8);
    kinds.forEach((a,i) => out.push(pick(at.has(i),a,out,seen)));
    return out;
  }
  const swap = (q, used, seen=[]) => pick(q.pts>1, Math.random()<.5?FACT:FAKE, used, seen);   // just as hard as q, for when q has already been read
  return {ALL, HARD:Object.keys(HARD), EASY:Object.keys(EASY), make, swap};
})();
if (typeof module!=='undefined') module.exports=FACTS;
