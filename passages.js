/* Passages for the solo typing test (whole passages, up to about 50 lines) and, cut into 2-6 line pieces (TP_RACE_TEXTS), for races.
   Players cannot change or choose the text.
   Typographic dashes and curly quotes are replaced with plain keyboard characters so every passage can be typed on any layout.
   A room stores only the passage NUMBER, so keep the order of this list stable: append new passages at the end. */
window.TP_PASSAGES = [
  {
    book: "Pride and Prejudice",
    author: "Jane Austen",
    text: "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families.",
  },
  {
    book: "Moby-Dick",
    author: "Herman Melville",
    text: "Call me Ishmael. Some years ago, never mind how long precisely, having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world.",
  },
  {
    book: "A Tale of Two Cities",
    author: "Charles Dickens",
    text: "It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness, it was the epoch of belief, it was the epoch of incredulity, it was the season of Light, it was the season of Darkness.",
  },
  {
    book: "Alice's Adventures in Wonderland",
    author: "Lewis Carroll",
    text: "Alice was beginning to get very tired of sitting by her sister on the bank, and of having nothing to do: once or twice she had peeped into the book her sister was reading, but it had no pictures or conversations in it.",
  },
  {
    book: "Great Expectations",
    author: "Charles Dickens",
    text: "My father's family name being Pirrip, and my Christian name Philip, my infant tongue could make of both names nothing longer or more explicit than Pip. So, I called myself Pip, and came to be called Pip.",
  },
  {
    book: "Frankenstein",
    author: "Mary Shelley",
    text: "It was on a dreary night of November that I beheld the accomplishment of my toils. With an anxiety that almost amounted to agony, I collected the instruments of life around me, that I might infuse a spark of being into the lifeless thing that lay at my feet.",
  },
  {
    book: "A Scandal in Bohemia",
    author: "Arthur Conan Doyle",
    text: "To Sherlock Holmes she is always the woman. I have seldom heard him mention her under any other name. In his eyes she eclipses and predominates the whole of her sex.",
  },
  {
    book: "Adventures of Huckleberry Finn",
    author: "Mark Twain",
    text: "You don't know about me without you have read a book by the name of The Adventures of Tom Sawyer; but that ain't no matter. That book was made by Mr. Mark Twain, and he told the truth, mainly.",
  },
  {
    book: "Treasure Island",
    author: "Robert Louis Stevenson",
    text: "Squire Trelawney, Dr. Livesey, and the rest of these gentlemen having asked me to write down the whole particulars about Treasure Island, from the beginning to the end, keeping nothing back but the bearings of the island.",
  },
  {
    book: "Peter Pan",
    author: "J. M. Barrie",
    text: "All children, except one, grow up. They soon know that they will grow up, and the way Wendy knew was this. One day when she was two years old she was playing in a garden, and she plucked another flower and ran with it to her mother.",
  },
  {
    book: "The Wonderful Wizard of Oz",
    author: "L. Frank Baum",
    text: "Dorothy lived in the midst of the great Kansas prairies, with Uncle Henry, who was a farmer, and Aunt Em, who was the farmer's wife. Their house was small, for the lumber to build it had to be carried by wagon many miles.",
  },
  {
    book: "The Time Machine",
    author: "H. G. Wells",
    text: "The Time Traveller, for so it will be convenient to speak of him, was expounding a recondite matter to us. His grey eyes shone and twinkled, and his usually pale face was flushed and animated.",
  },
  {
    book: "A Christmas Carol",
    author: "Charles Dickens",
    text: "Marley was dead: to begin with. There is no doubt whatever about that. The register of his burial was signed by the clergyman, the clerk, the undertaker, and the chief mourner.",
  },
  {
    book: "Walden",
    author: "Henry David Thoreau",
    text: "I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived.",
  },
  {
    book: "Emma",
    author: "Jane Austen",
    text: "Emma Woodhouse, handsome, clever, and rich, with a comfortable home and happy disposition, seemed to unite some of the best blessings of existence; and had lived nearly twenty-one years in the world with very little to distress or vex her.",
  },
  {
    book: "Anne of Green Gables",
    author: "L. M. Montgomery",
    text: "Mrs. Rachel Lynde lived just where the Avonlea main road dipped down into a little hollow, fringed with alders and ladies' eardrops and traversed by a brook that had its source away back in the woods of the old Cuthbert place.",
  },
  /* ---- appended passages (keep these at the end so saved room numbers stay valid) ---- */
  {
    book: "Jane Eyre",
    author: "Charlotte Bronte",
    text: "There was no possibility of taking a walk that day. We had been wandering, indeed, in the leafless shrubbery an hour in the morning; but since dinner the cold winter wind had brought with it clouds so sombre, and a rain so penetrating, that further out-door exercise was now out of the question.",
  },
  {
    book: "The Great Gatsby",
    author: "F. Scott Fitzgerald",
    text: 'In my younger and more vulnerable years my father gave me some advice that I\'ve been turning over in my mind ever since. "Whenever you feel like criticizing anyone," he told me, "just remember that all the people in this world haven\'t had the advantages that you\'ve had."',
  },
  {
    book: "Wuthering Heights",
    author: "Emily Bronte",
    text: "1801. I have just returned from a visit to my landlord, the solitary neighbour that I shall be troubled with. This is certainly a beautiful country! In all England, I do not believe that I could have fixed on a situation so completely removed from the stir of society.",
  },
  {
    book: "Little Women",
    author: "Louisa May Alcott",
    text: '"Christmas won\'t be Christmas without any presents," grumbled Jo, lying on the rug. "It\'s so dreadful to be poor!" sighed Meg, looking down at her old dress. "I don\'t think it\'s fair for some girls to have plenty of pretty things, and other girls nothing at all," added little Amy, with an injured sniff.',
  },
  {
    book: "Hamlet",
    author: "William Shakespeare",
    text: "To be, or not to be, that is the question: Whether 'tis nobler in the mind to suffer the slings and arrows of outrageous fortune, or to take arms against a sea of troubles and by opposing end them? To die, to sleep; no more.",
  },
  {
    book: "The Picture of Dorian Gray",
    author: "Oscar Wilde",
    text: "The studio was filled with the rich odour of roses, and when the light summer wind stirred amidst the trees of the garden, there came through the open door the heavy scent of the lilac, or the more delicate perfume of the pink-flowering thorn.",
  },
  {
    book: "The Metamorphosis",
    author: "Franz Kafka",
    text: "One morning, when Gregor Samsa woke from troubled dreams, he found himself transformed in his bed into a horrible vermin. He lay on his armour-like back, and if he lifted his head a little he could see his brown belly, slightly domed and divided by arches into stiff sections.",
  },
  {
    book: "The Call of the Wild",
    author: "Jack London",
    text: "Buck did not read the newspapers, or he would have known that trouble was brewing, not alone for himself, but for every tide-water dog, strong of muscle and with warm, long hair, from Puget Sound to San Diego.",
  },
  {
    book: "The Adventures of Sherlock Holmes",
    author: "Arthur Conan Doyle",
    text: "I had called upon my friend, Mr. Sherlock Holmes, one day in the autumn of last year and found him in deep conversation with a very stout, florid-faced, elderly gentleman with fiery red hair. With an apology for my intrusion, I was about to withdraw when Holmes pulled me abruptly into the room.",
  },
  {
    book: "Robinson Crusoe",
    author: "Daniel Defoe",
    text: "I was born in the year 1632, in the city of York, of a good family, though not of that country, my father being a foreigner of Bremen, who settled first at Hull. He got a good estate by merchandise, and leaving off his trade, lived afterwards at York.",
  },
  {
    book: "The Secret Garden",
    author: "Frances Hodgson Burnett",
    text: "When Mary Lennox was sent to Misselthwaite Manor to live with her uncle everybody said she was the most disagreeable-looking child ever seen. It was true, too. She had a little thin face and a little thin body, thin light hair and a sour expression.",
  },
  {
    book: "Sense and Sensibility",
    author: "Jane Austen",
    text: "The family of Dashwood had long been settled in Sussex. Their estate was large, and their residence was at Norland Park, in the centre of their property, where, for many generations, they had lived in so respectable a manner as to engage the general good opinion of their surrounding acquaintance.",
  },
  {
    book: "Through the Looking-Glass",
    author: "Lewis Carroll",
    text: "One thing was certain, that the white kitten had had nothing to do with it: it was the black kitten's fault entirely. For the white kitten had been having its face washed by the old cat for the last quarter of an hour, and bearing it pretty well, considering.",
  },
  {
    book: "The Strange Case of Dr Jekyll and Mr Hyde",
    author: "Robert Louis Stevenson",
    text: "Mr. Utterson the lawyer was a man of a rugged countenance that was never lighted by a smile; cold, scanty and embarrassed in discourse; backward in sentiment; lean, long, dusty, dreary and yet somehow lovable.",
  },
  {
    book: "The Wind in the Willows",
    author: "Kenneth Grahame",
    text: "The Mole had been working very hard all the morning, spring-cleaning his little home. First with brooms, then with dusters; then on ladders and steps and chairs, with a brush and a pail of whitewash; till he had dust in his throat and eyes, and splashes of whitewash all over his black fur.",
  },
  {
    book: "Middlemarch",
    author: "George Eliot",
    text: "Miss Brooke had that kind of beauty which seems to be thrown into relief by poor dress. Her hand and wrist were so finely formed that she could wear sleeves not less bare of style than those in which the Blessed Virgin appeared to Italian painters.",
  },
  {
    book: "The Adventures of Tom Sawyer",
    author: "Mark Twain",
    text: '"Tom!" No answer. "Tom!" No answer. "What\'s gone with that boy, I wonder? You TOM!" No answer. The old lady pulled her spectacles down and looked over them about the room; then she put them up and looked out under them.',
  },
  {
    book: "Pride and Prejudice",
    author: "Jane Austen",
    text: '"My dear Mr. Bennet," said his lady to him one day, "have you heard that Netherfield Park is let at last?" Mr. Bennet replied that he had not. "But it is," returned she; "for Mrs. Long has just been here, and she told me all about it."',
  },
  {
    book: "Gulliver's Travels",
    author: "Jonathan Swift",
    text: "My father had a small estate in Nottinghamshire; I was the third of five sons. He sent me to Emmanuel College in Cambridge at fourteen years old, where I resided three years, and applied myself close to my studies.",
  },
  {
    book: "Heart of Darkness",
    author: "Joseph Conrad",
    text: "The Nellie, a cruising yawl, swung to her anchor without a flutter of the sails, and was at rest. The flood had made, the wind was nearly calm, and being bound down the river, the only thing for it was to come to and wait for the turn of the tide.",
  },
  {
    book: "Alice's Adventures in Wonderland",
    author: "Lewis Carroll",
    text: "Down, down, down. Would the fall never come to an end. I wonder how many miles I have fallen by this time, she said aloud.",
  },
  {
    book: "A Tale of Two Cities",
    author: "Charles Dickens",
    text: "It is a far, far better thing that I do, than I have ever done. It is a far, far better rest that I go to than I have ever known.",
  },
  {
    book: "The Time Machine",
    author: "H. G. Wells",
    text: "The Time Traveller, for so it will be convenient to speak of him, was expounding a recondite matter to us.",
  },
  {
    book: "Robinson Crusoe",
    author: "Daniel Defoe",
    text: "I was born in the year 1632, in the city of York, of a good family, though not of that country, my father being a foreigner of Bremen.",
  },
  {
    book: "The Hound of the Baskervilles",
    author: "Arthur Conan Doyle",
    text: "Mr. Sherlock Holmes, who was usually very late in the mornings, save upon those not infrequent occasions when he was up all night, was seated at the breakfast table.",
  },
  {
    book: "Little Women",
    author: "Louisa May Alcott",
    text: "Christmas won't be Christmas without any presents, grumbled Jo, lying on the rug. It's so dreadful to be poor, sighed Meg, looking down at her old dress.",
  },
  {
    book: "Jane Eyre",
    author: "Charlotte Bronte",
    text: "There was no possibility of taking a walk that day. We had been wandering in the leafless shrubbery an hour in the morning.",
  },
  {
    book: "Oliver Twist",
    author: "Charles Dickens",
    text: "Among other public buildings in a certain town, which for many reasons it will be prudent to refrain from mentioning, there is one anciently common to most towns, namely, a workhouse.",
  },
  {
    book: "Kidnapped",
    author: "Robert Louis Stevenson",
    text: "I will begin the story of my adventures with a certain morning early in the month of June, the year of grace 1751, when I took the key for the last time out of the door of my father's house.",
  },
  {
    book: "Black Beauty",
    author: "Anna Sewell",
    text: "The first place that I can well remember was a large pleasant meadow with a pond of clear water in it.",
  },
  {
    book: "The Jungle Book",
    author: "Rudyard Kipling",
    text: "It was seven o'clock of a very warm evening in the Seeonee hills when Father Wolf woke up from his day's rest, scratched himself, yawned, and spread out his paws one after the other to get rid of the sleepy feeling in their tips.",
  },
  {
    book: "Frankenstein",
    author: "Mary Shelley",
    text: "You will rejoice to hear that no disaster has accompanied the commencement of an enterprise which you have regarded with such evil forebodings.",
  },
  {
    book: "Persuasion",
    author: "Jane Austen",
    text: "Sir Walter Elliot, of Kellynch Hall, in Somersetshire, was a man who, for his own amusement, never took up any book but the Baronetage.",
  },
  {
    book: "Northanger Abbey",
    author: "Jane Austen",
    text: "No one who had ever seen Catherine Morland in her infancy would have supposed her born to be an heroine.",
  },
  {
    book: "The Adventures of Tom Sawyer",
    author: "Mark Twain",
    text: "The old lady pulled her spectacles down and looked over them about the room. Then she put them up and looked out under them.",
  },
  {
    book: "David Copperfield",
    author: "Charles Dickens",
    text: "Whether I shall turn out to be the hero of my own life, or whether that station will be held by anybody else, these pages must show.",
  },
  {
    book: "A Christmas Carol",
    author: "Charles Dickens",
    text: "Marley was dead, to begin with. There is no doubt whatever about that. The register of his burial was signed by the clergyman, the clerk, the undertaker, and the chief mourner. Scrooge signed it. And Scrooge's name was good upon Change, for anything he chose to put his hand to.",
  },
  {
    book: "Wuthering Heights",
    author: "Emily Bronte",
    text: "I have just returned from a visit to my landlord, the solitary neighbour that I shall be troubled with. This is certainly a beautiful country.",
  },
  {
    book: "The Wonderful Wizard of Oz",
    author: "L. Frank Baum",
    text: "The cyclone had set the house down very gently, for a cyclone, in the midst of a country of marvelous beauty. There were lovely patches of greensward all about, with stately trees bearing rich and luscious fruits.",
  },
  {
    book: "Treasure Island",
    author: "Robert Louis Stevenson",
    text: "Squire Trelawney, Dr. Livesey, and the rest of these gentlemen having asked me to write down the whole particulars about Treasure Island, from the beginning to the end, keeping nothing back but the bearings of the island, and that only because there is still treasure not yet lifted, I take up my pen in the year of grace 17 and go back to the time when my father kept the Admiral Benbow inn.",
  },
  {
    book: "Jane Eyre",
    author: "Charlotte Bronte",
    text: "There was no possibility of taking a walk that day. We had been wandering, indeed, in the leafless shrubbery an hour in the morning, but since dinner the cold winter wind had brought with it clouds so sombre, and a rain so penetrating, that further outdoor exercise was now out of the question. I was glad of it. I never liked long walks, especially on chilly afternoons.",
  },
  {
    book: "Moby-Dick",
    author: "Herman Melville",
    text: "Whenever I find myself growing grim about the mouth, whenever it is a damp, drizzly November in my soul, whenever I find myself involuntarily pausing before coffin warehouses, and bringing up the rear of every funeral I meet, then, I account it high time to get to sea as soon as I can.",
  },
  {
    book: "Walden",
    author: "Henry David Thoreau",
    text: "I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived. I did not wish to live what was not life, living is so dear, nor did I wish to practise resignation, unless it was quite necessary.",
  },
  {
    book: "A Tale of Two Cities",
    author: "Charles Dickens",
    text: "It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness, it was the epoch of belief, it was the epoch of incredulity, it was the season of Light, it was the season of Darkness, it was the spring of hope, it was the winter of despair, we had everything before us, we had nothing before us.",
  },
  {
    book: "The Great Gatsby",
    author: "F. Scott Fitzgerald",
    text: "In my younger and more vulnerable years my father gave me some advice that I have been turning over in my mind ever since. Whenever you feel like criticizing anyone, he told me, just remember that all the people in this world have not had the advantages that you have had.",
  },
  {
    book: "On the Origin of Species",
    author: "Charles Darwin",
    text: "When on board His Majesty's ship Beagle, as naturalist, I was much struck with certain facts in the distribution of the inhabitants of South America, and in the geological relations of the present to the past inhabitants of that continent.",
  },
  {
    book: "Pride and Prejudice",
    author: "Jane Austen",
    text: "However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered the rightful property of some one or other of their daughters. My dear Mr. Bennet, said his lady to him one day, have you heard that Netherfield Park is let at last.",
  },
  {
    book: "A Scandal in Bohemia",
    author: "Arthur Conan Doyle",
    text: "To Sherlock Holmes she is always the woman. I have seldom heard him mention her under any other name. In his eyes she eclipses and predominates the whole of her sex. It was not that he felt any emotion akin to love for Irene Adler. All emotions, and that one particularly, were abhorrent to his cold, precise but admirably balanced mind.",
  },
  {
    book: "Anne of Green Gables",
    author: "L. M. Montgomery",
    text: "Mrs. Rachel Lynde lived just where the Avonlea main road dipped down into a little hollow, fringed with alders and ladies' eardrops and traversed by a brook.",
  },
  {
    book: "The Call of the Wild",
    author: "Jack London",
    text: "Buck did not read the newspapers, or he would have known that trouble was brewing, not alone for himself, but for every tide water dog, strong of muscle and with warm, long hair, from Puget Sound to San Diego.",
  },
  {
    book: "Everyday practice",
    author: "Frokey",
    text: "Good typing is a habit built one calm minute at a time. Keep your eyes on the text, let your fingers find their keys, and speed will follow.",
  },
  {
    book: "Everyday practice",
    author: "Frokey",
    text: "Slow down just enough to stay accurate. A clean line typed at a steady pace is worth more than a fast line full of mistakes.",
  },
  {
    book: "Everyday practice",
    author: "Frokey",
    text: "The morning was quiet, and the town was still asleep. A baker lit his oven, a dog stretched in the sun, and the first bus rolled down the empty street toward the harbour.",
  },
  {
    book: "Everyday practice",
    author: "Frokey",
    text: "Every expert was once a beginner. Practise a little each day, rest your hands when they feel tired, and you will be surprised how far you have come in a month.",
  },
  /* ---- added later: more passages for the typing test (races cut 2-6 line pieces from these, see TP_RACE_TEXTS below).
     The classics are short public-domain excerpts; the "Frokey original" stories are written for Frokey. Append only, never reorder. ---- */
  {
    book: "Alice's Adventures in Wonderland (the fall)",
    author: "Lewis Carroll",
    text: "In another moment down went Alice after it, never once considering how in the world she was to get out again. The rabbit-hole went straight on like a tunnel for some way, and then dipped suddenly down, so suddenly that Alice had not a moment to think about stopping herself before she found herself falling down a very deep well.",
  },
  {
    book: "The Wonderful Wizard of Oz",
    author: "L. Frank Baum",
    text: "Dorothy lived in the midst of the great Kansas prairies, with Uncle Henry, who was a farmer, and Aunt Em, who was the farmer's wife. Their house was small, for the lumber to build it had to be carried by wagon many miles. There were four walls, a floor and a roof, which made one room.",
  },
  {
    book: "Peter Pan",
    author: "J. M. Barrie",
    text: "All children, except one, grow up. They soon know that they will grow up, and the way Wendy knew was this. One day when she was two years old she was playing in a garden, and she plucked another flower and ran with it to her mother. I suppose she must have looked rather delightful, for Mrs. Darling put her hand to her heart and cried, Oh, why can't you remain like this for ever!",
  },
  {
    book: "The Jungle Book",
    author: "Rudyard Kipling",
    text: "It was seven o'clock of a very warm evening in the Seeonee hills when Father Wolf woke up from his day's rest, scratched himself, yawned, and spread out his paws one after the other to get rid of the sleepy feeling in their tips. Mother Wolf lay with her big gray nose dropped across her four tumbling, squealing cubs, and the moon shone into the mouth of the cave where they all lived.",
  },
  {
    book: "The Wind in the Willows",
    author: "Kenneth Grahame",
    text: "The Mole had been working very hard all the morning, spring-cleaning his little home. First with brooms, then with dusters; then on ladders and steps and chairs, with a brush and a pail of whitewash; till he had dust in his throat and eyes, and splashes of whitewash all over his black fur, and an aching back and weary arms. Spring was moving in the air above and in the earth below and around him.",
  },
  {
    book: "Jane Eyre",
    author: "Charlotte Bronte",
    text: "There was no possibility of taking a walk that day. We had been wandering, indeed, in the leafless shrubbery an hour in the morning; but since dinner the cold winter wind had brought with it clouds so sombre, and a rain so penetrating, that further out-door exercise was now out of the question.",
  },
  {
    book: "The War of the Worlds",
    author: "H. G. Wells",
    text: "No one would have believed in the last years of the nineteenth century that this world was being watched keenly and closely by intelligences greater than man's and yet as mortal as his own; that as men busied themselves about their various concerns they were scrutinised and studied, perhaps almost as narrowly as a man with a microscope might scrutinise the transient creatures that swarm and multiply in a drop of water.",
  },
  {
    book: "The Call of the Wild",
    author: "Jack London",
    text: "Buck did not read the newspapers, or he would have known that trouble was brewing, not alone for himself, but for every tide-water dog, strong of muscle and with warm, long hair, from Puget Sound to San Diego. Because men, groping in the Arctic darkness, had found a yellow metal, and because steamship and transportation companies were booming the find, thousands of men were rushing into the Northland.",
  },
  {
    book: "The Secret Garden",
    author: "Frances Hodgson Burnett",
    text: "When Mary Lennox was sent to Misselthwaite Manor to live with her uncle everybody said she was the most disagreeable-looking child ever seen. It was true, too. She had a little thin face and a little thin body, thin light hair and a sour expression. Her hair was yellow, and her face was yellow because she had been born in India and had always been ill in one way or another.",
  },
  {
    book: "Black Beauty",
    author: "Anna Sewell",
    text: "The first place that I can well remember was a large pleasant meadow with a pond of clear water in it. Some shady trees leaned over it, and rushes and water-lilies grew at the deep end. Over the hedge on one side we looked into a plough field, and on the other we looked over a gate at our master's house, which stood by the roadside.",
  },
  {
    book: "Walden",
    author: "Henry David Thoreau",
    text: "I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived. I did not wish to live what was not life, living is so dear; nor did I wish to practise resignation, unless it was quite necessary.",
  },
  {
    book: "The Great Gatsby",
    author: "F. Scott Fitzgerald",
    text: "In my younger and more vulnerable years my father gave me some advice that I have been turning over in my mind ever since. Whenever you feel like criticizing any one, he told me, just remember that all the people in this world haven't had the advantages that you've had.",
  },
  {
    book: "The Odyssey (Butler translation)",
    author: "Homer",
    text: "Tell me, O Muse, of that ingenious hero who travelled far and wide after he had sacked the famous town of Troy. Many cities did he visit, and many were the nations with whose manners and customs he was acquainted; moreover he suffered much by sea while trying to save his own life and bring his men safely home.",
  },
  {
    book: "The Happy Prince",
    author: "Oscar Wilde",
    text: "High above the city, on a tall column, stood the statue of the Happy Prince. He was gilded all over with thin leaves of fine gold, for eyes he had two bright sapphires, and a large red ruby glowed on his sword-hilt. He was very much admired indeed.",
  },
  {
    book: "Emma",
    author: "Jane Austen",
    text: "Emma Woodhouse, handsome, clever, and rich, with a comfortable home and happy disposition, seemed to unite some of the best blessings of existence; and had lived nearly twenty-one years in the world with very little to distress or vex her.",
  },
  {
    book: "The Hound of the Baskervilles",
    author: "Arthur Conan Doyle",
    text: "Mr. Sherlock Holmes, who was usually very late in the mornings, save upon those not infrequent occasions when he was up all night, was seated at the breakfast table. I stood upon the hearth-rug and picked up the stick which our visitor had left behind him the night before.",
  },
  {
    book: "The Tortoise and the Hare (retold)",
    author: "Aesop",
    text: "A hare once laughed at a tortoise for walking so slowly. The tortoise only smiled and offered to race him to the edge of the forest. The hare agreed at once, and he dashed off so fast that he was soon far out of sight. Feeling certain of victory, he lay down in the shade to rest. The tortoise kept walking, one patient step after another, and when the hare woke up the race was already over.",
  },
  {
    book: "The Lion and the Mouse (retold)",
    author: "Aesop",
    text: "A little mouse ran across the paws of a sleeping lion and woke him up. The lion caught her and was about to eat her, but she begged him to let her go and promised to repay his kindness one day. The lion laughed, yet he set her free. Not long afterwards he was caught in a hunter's net, and the mouse gnawed through the ropes until he was free.",
  },
  {
    book: "The Ramen Shop at the End of the Line",
    author: "Frokey original",
    text: "The last train of the night stopped at a station with no name, and only one light was still burning there. It came from a tiny ramen shop under the platform, where an old cook stirred a huge pot and hummed to himself. Travellers who found the shop always said the same thing. The broth tasted exactly like the meal they missed most, and nobody ever remembered paying.",
  },
  {
    book: "Festival Night",
    author: "Frokey original",
    text: "On the last night of summer the whole town gathered by the river with paper lanterns and warm sweet buns. Children ran between the stalls with goldfish in plastic bags. Old friends argued happily about whose grandmother had made the best rice cakes. At nine o'clock the first firework rose over the water, burst into a huge silver flower and lit every upturned face with the same quiet wonder.",
  },
  {
    book: "The Shrine Cat",
    author: "Frokey original",
    text: "Nobody could say how long the grey cat had lived at the mountain shrine. Monks fed her, pilgrims bowed to her, and every morning she sat on the stone steps as if she were counting visitors. A boy who came to the shrine to pray for good marks swore that she winked at him. He passed his exam that spring, and he never again doubted that some cats hear every wish.",
  },
  {
    book: "The Practice Room",
    author: "Frokey original",
    text: "The practice room on the third floor was small, warm and always smelled of dust and old varnish. Every evening a girl named Rin stayed there long after the others had gone, playing one hard passage until her fingers ached. She was not the most gifted student in the school. She had simply decided that a difficult thing becomes easy only after you stop being afraid of repeating it.",
  },
  {
    book: "The Rainy Day Dojo",
    author: "Frokey original",
    text: "Rain drummed on the tin roof of the old dojo while the students sat in a quiet line along the wall. Their teacher walked slowly in front of them with his hands behind his back. Today, he said, you will not practise a single technique. Today you will sit still, listen to the water and learn that the strongest thing in the room is the one that does not hurry.",
  },
  {
    book: "The Mountain Train",
    author: "Frokey original",
    text: "The little red train climbed through the pines at the speed of a sleepy cow. Every few minutes it stopped at a station with a single bench and a single hanging flower pot. Passengers drank tea from flasks and watched the clouds drift past the windows. By the time the line reached the sea, the whole carriage had fallen silent, as if the water were a story that nobody wanted to interrupt.",
  },
  {
    book: "The Witch's Bakery",
    author: "Frokey original",
    text: "Above the harbour, on a crooked street full of crooked houses, stood a bakery run by a young witch named Marla. Her bread rose before dawn without any help from the oven, and her cinnamon rolls could cheer up the grumpiest sailor on the dock. Customers came for the food and stayed for the conversation, because Marla had a rare gift. She remembered what everyone had said the week before.",
  },
  {
    book: "The Dragon Library",
    author: "Frokey original",
    text: "The great library of Vesper was guarded by a dragon who could not read. She lay curled around the main hall with her golden eyes half closed, listening to scholars whisper the names of old books. In the evenings a small apprentice crept in and read aloud to her until the candles burned low. By winter the dragon knew every story by heart and had begun to purr.",
  },
  {
    book: "Space Cafe",
    author: "Frokey original",
    text: "On the edge of the Orion docks there was a cafe with a window that looked out over eleven thousand ships. The owner was a patient robot with a kettle for a head, and every cup he served came with a small glowing star on the foam. Pilots from distant systems stopped there between long flights, and for ten quiet minutes nobody cared who had won the war.",
  },
  {
    book: "The Robot Gardener",
    author: "Frokey original",
    text: "After the city emptied, one old robot stayed behind to look after the rooftop garden. It watered the tomatoes, trimmed the roses and spoke politely to every bee. Nobody had told it to continue, and nobody had told it to stop. When the first family finally returned after many years, they found a green paradise waiting in the sky, and a small rusty machine that had never once forgotten its work.",
  },
  {
    book: "The Girl Who Typed the Stars",
    author: "Frokey original",
    text: "Every night after supper, Mei sat at the old keyboard in her grandfather's study and typed one page of the long story he had left unfinished. Her fingers were slow at first and stumbled over the hard letters. But night by night they grew quicker, and the pages began to glow. By spring she could type faster than she could think, and the story was complete.",
  },
  {
    book: "The Lighthouse Keeper",
    author: "Frokey original",
    text: "At the edge of a cold grey sea, a lighthouse keeper climbed one hundred and twelve steps every evening to light the great lamp. Ships passed in the dark and never knew his name. He did not mind. He believed that the best kind of help is the kind nobody notices, a steady light kept burning for strangers who simply want to find their way home.",
  },
  {
    book: "The Market of Small Wonders",
    author: "Frokey original",
    text: "Once a year, on the longest night of winter, a market appeared in the old square where there had been nothing the day before. Its stalls sold bottled echoes, jars of warm wind and tiny clocks that ran on gentle thoughts. Nobody ever saw the merchants arrive or leave. By morning the square was empty again, and only a faint scent of cinnamon lingered over the stones.",
  },
  {
    book: "The Ember of Hollow Leaf",
    author: "Frokey original (shinobi-style story)",
    text: "The village of Hollow Leaf sat at the bottom of a green valley, where the mist rolled in every dawn and left the rooftops wet and shining. Kaito had lived there all of his fourteen years, and in all that time he had never once been the fastest, the strongest or the cleverest student in the academy. He was simply the one who stayed longest. When the other boys went home to supper, Kaito stayed behind in the training yard, throwing the same wooden blade at the same worn post until his arms shook and the stars came out above the cedar trees. His teacher, an old woman named Master Ume, watched him from the porch most evenings. She never said a word about it. She drank her tea, folded her hands in her sleeves and let the boy fail in peace. Only on the night before the great trial did she finally call him over and set a small clay lamp beside him on the step. Tomorrow the whole valley will come to watch, she told him. The proud ones will show their speed and the clever ones will show their tricks, so what will you show them? Kaito looked at his blistered hands and answered quietly that he had nothing to show, only what he had practised. Master Ume smiled as if that were the best answer she had heard in forty years. She lit the lamp with a single spark and told him to keep it burning until the sun rose. It was a strange task, because the wind was strong that night and the flame was small. Each time a gust crept across the yard, Kaito cupped his palms around the light and bent his body against the cold. He did not sleep and he did not complain. By the time the first pale line of gold touched the mountains, his back ached and his eyes stung, but the little ember was still alive. The trial began at noon. Drums rolled across the valley, and the villagers gathered along the stone walls in their festival robes. One by one the students stepped forward. Ren, the fastest runner in the academy, crossed the river stones in a blur of white spray. Hana, who could fold a scroll into a hundred paper cranes, filled the sky with wings. The crowd cheered until the cedar branches trembled. When Kaito's name was called, a quiet fell over the yard. He walked to the centre of the circle, set down the clay lamp and sat before it with his legs crossed. Someone laughed behind the wall. Someone else whispered that the boy had lost his nerve. Kaito paid them no attention. He simply watched the flame, steady and golden, and he let his breathing slow until it matched the rhythm of the light. Then the storm arrived. It rolled over the ridge with no warning, dark and heavy, and the wind tore the banners from their poles. Rain struck the yard in sheets. Lanterns went out along the walls, and the drums fell silent. Every torch in the valley died within a minute, and the villagers shouted in the sudden gloom. Only one light remained. It burned low and stubborn in the middle of the circle, sheltered by two scarred hands that had spent a lifetime learning how to hold on. The wind pushed and the rain hammered, but the ember did not bend. Slowly the students, the teachers and the frightened villagers turned toward it, and they began to walk across the muddy ground until they stood in a wide ring around that single flame. Kaito lifted his head. His voice was soft, yet everyone heard it as he asked them to bring their torches closer, because one small fire is enough to wake a hundred more. One after another the villagers leaned in and lit their lamps from his. The light spread from hand to hand, around the circle and up the stone steps, until the whole valley glowed gold beneath the storm clouds. Master Ume watched from the porch with her hands folded in her sleeves, and for the first time in many years, she was not able to hide her tears. That evening the elders named Kaito the keeper of the village flame. He never became the fastest or the strongest. He became something rarer, a person who could be trusted to keep the light going when everyone else had given up on the dark.",
  },
  {
    book: "Steel Sky Academy",
    author: "Frokey original (mecha-pilot story)",
    text: "Every autumn the floating city of Meridian opened the gates of Steel Sky Academy to one hundred new pilots, and every autumn the sky above the training grounds filled with the thunder of engines. Mira Takanashi stood on the edge of the launch deck with her helmet under her arm, watching the older cadets roar upward in trails of blue fire. She had never flown anything larger than a repair drone. Her father had been a mechanic, and her mother had mended sails on the lower docks, and neither of them had ever dreamed that their daughter would be offered a seat in a battle frame. The offer had come by accident. Three weeks earlier a test pilot had crashed a prototype into the harbour, and Mira had pulled the damaged cockpit from the water with a borrowed crane. The academy inspector had watched her work and said only one sentence: a person who can save a machine like that can learn to fly one. Now the machine waited for her at the end of the deck, tall and patient, painted the dull grey of an unclaimed frame. Its instructor, a lean woman named Captain Orlov, walked slowly around it with a clipboard and a frown. She had trained pilots for twenty years and had learned to distrust talent. She preferred people who listened. Listen carefully, Orlov said. The frame does not fly because you are brave, it flies because you are calm. Every fear you carry into that cockpit becomes a tremor in the controls, so breathe in, breathe out, and tell the machine the truth. Mira climbed the ladder, slid into the narrow seat and pulled the harness tight. The cockpit smelled of oil and warm metal, and it reminded her so strongly of her father's workshop that her shoulders loosened at once. She placed her palms on the control spheres. The display woke with a soft chime, and a pale line of text crossed the glass to tell her that the pilot was recognised and the systems were awake. The first lift was clumsy. The frame wobbled, tilted left and rose in a shuddering jump that sent a flock of gulls scattering from the rail. Somewhere below, a group of older cadets laughed. Mira gritted her teeth, forced her breathing to slow and let her hands relax. She stopped fighting the controls and began to feel them instead, the way she used to feel a loose bolt through the handle of a wrench. The shaking faded. The tilt eased. The frame steadied, and the world opened beneath her feet like a map unrolled across the sea. For the first time in her life she was above the clouds. The wind sang along the metal skin, the sun burned white across the horizon, and the floating cities of the archipelago glittered far away like scattered coins. She laughed out loud, a short, startled sound that echoed inside the helmet. Then the alarm cut through her joy. A cargo skiff had drifted off its route and was tumbling toward the lower docks, its engines choked with smoke. Below it lay the market streets, crowded with morning shoppers. Captain Orlov's voice crackled in her ear, ordering her to hold the course line. Mira looked at the skiff. She looked at the market. Then she tilted the frame into a steep dive, and the wind howled around her like a wild animal. She caught the skiff by its tail fin, cut the ruined engines with the frame's clumsy fingers and held on while the heavy hull groaned against her arms. Slowly, painfully, she carried it out over the open water and let it settle on the waves. When she returned to the deck, her hands were trembling and her face was pale. Orlov stood waiting with the clipboard pressed against her chest. She said nothing for a long moment. Then she tore the page in half, dropped it into the wind and nodded once. You disobeyed an order, she said at last, and then she added that Mira was welcome at Steel Sky Academy.",
  },
  {
    book: "The Lantern Gate",
    author: "Frokey original (isekai-style story)",
    text: "Haruto Minase woke up on a hillside under two moons. For a long minute he lay perfectly still in the silver grass, certain that he was dreaming, because the last thing he remembered was running for the evening train with a bag of groceries in one hand and his phone in the other. There had been a flash of white light at the crossing, a sound like a bell struck underwater, and then nothing at all. Now the air smelled of pine smoke and wild honey. A river of fireflies drifted across the valley below, and far beyond it a tall gate of pale stone stood alone in a field, with hundreds of paper lanterns hanging from its arch. Each lantern glowed a different colour. None of them swayed, though the wind was blowing hard enough to bend the grass. He walked toward the gate because there was nowhere else to go. Along the road he met a fox with three tails, who watched him pass without a sound, and a pair of travelling merchants whose cart was pulled by something that looked like a very polite bear. The merchants bowed to him as if he were an old friend. They pointed at his school uniform, laughed kindly and offered him a rice ball wrapped in a leaf. Haruto accepted it with trembling hands and discovered that he was starving. By the time he reached the gate, the sky had turned deep violet and the lanterns burned brighter. An old woman sat on a stool beneath the arch, mending a robe by lantern light. She did not look up when he arrived. She only held out her palm and said the words he had been dreading, in a language he had never studied but understood perfectly well. Everyone who walks into this world must leave something behind. What will you give? Haruto stood there for a long time. He thought about his home, his friends and the small apartment with the broken window latch. He thought about the exam he had been afraid of and the dream he had given up last spring without telling anyone. At last he reached into his pocket and found his phone, dark and silent and useless here. He set it in her palm. The old woman shook her head. Not that, she said gently. Machines are only machines. Give me something you are afraid of losing. He closed his eyes. What he feared most, he realised, was not losing his old life. It was never becoming anyone worth remembering. All his life he had waited for some great sign, some golden chance to prove he mattered, and he had spent so long waiting that he had forgotten how to begin. He told her this in a whisper, and the old woman nodded as if she had heard it a thousand times before. One of the lanterns above her head flickered and turned the soft white of early morning. She took it down and placed it in his hands. It was warm, and it weighed nothing at all. This lantern holds the fear you gave me, she said. In return, I give you a road. Walk it, and the world will answer you one step at a time. Haruto bowed, lifted the lantern and stepped through the gate. On the other side the road unrolled across the dark plains toward a distant city of towers and bridges, where thousands of windows shone like fallen stars. He did not know what waited there. He did not know whether he would find a sword or a spell, a friend or an enemy, a way home or a reason to stay. But the light in his hands was steady, and his feet had already begun to move. Behind him the old woman went back to her sewing. The lanterns on the arch glowed a little warmer than before, and one of them, small and white and new, shone brighter than all the rest.",
  },
  {
    book: "Moonlit Blade at Harukawa Pass",
    author: "Frokey original (samurai-style story)",
    text: "Snow had been falling on Harukawa Pass for three days when the wandering swordsman Tendo came down from the mountains with a cracked bamboo hat and a blade he had not drawn in ten years. The road ahead was white and silent. Even the pines stood hushed under their heavy coats, and the only sound was the slow crunch of his sandals and the distant ring of a temple bell somewhere below the clouds. He stopped at a roadside tea house, a low wooden hut with a leaning roof and a single red lantern. The owner, a thin man with nervous hands, poured him tea without being asked and lowered his voice to a whisper. A band of raiders had taken the old fortress above the pass, he explained. They had taxed every traveller for a season, and the villagers had begun to leave in the night, carrying their children and their rice sacks and their broken hopes. Tendo drank the tea slowly. He watched the steam curl and vanish. When the cup was empty, he set a coin on the counter and rose without a word. The owner looked at the old scabbard at his waist and then at his scarred knuckles. You are not going up there, he said. Nobody comes back from that fortress. The swordsman only smiled. I am not going up to fight, he replied. I am going up to talk. The climb took until dusk. By then the moon had risen, enormous and pale, and the snow glowed like silver cloth. At the top of the road a gate of black timber stood open, and in the courtyard beyond it a dozen men sat around a fire, passing a jug of rice wine and laughing at some joke. They fell silent when the stranger walked in. Their leader, a broad man with a braided beard, rose slowly and rested a hand on his sword. Tendo bowed. He did it with the careful respect of a guest entering a stranger's home, and the raiders did not know what to make of it. He asked for permission to warm his hands. He thanked them for the fire. Then he sat down in the snow across from the leader and set his sheathed blade on the ground between them, with the handle pointing away. I have carried that sword for thirty years, he told the circle. I have won more duels than I can count, and I have never once been proud of it. Every man I defeated had a family waiting somewhere. Every victory left a little more silence in my house. I came here tonight because I would like to spare you the same silence. The leader scoffed, but his hand loosened on his hilt. One of the younger raiders, a boy no older than sixteen, stared into the fire and said nothing. The wind rose and fell. Somewhere in the dark below, the temple bell rang again. For a long while no one spoke. Then the boy stood up, bowed to the swordsman and walked out through the black gate, and a moment later another man followed him, and then another. The leader watched them go with a heavy face. At last he lifted his sword, laid it across the snow beside Tendo's and sat down heavily with his head in his hands. At dawn the sun climbed over the ridge and turned the whole pass to gold. Tendo rose, stiff with cold, and picked up his scabbard. He had not drawn his blade. He walked down the road toward the village with the first light on his shoulders, and behind him the fortress gate stood open to the morning like a door that had finally been left unlocked.",
  },
  {
    book: "Salt and Starlight",
    author: "Frokey original (sea-adventure story)",
    text: "The ship called the Wandering Heron had no flag, no cannon and no captain's cabin, but she had a crew of seven stubborn dreamers and a chart that nobody else on the sea believed in. Her skipper was a girl named Sora Beckett, sixteen years old and sunburned to the colour of cinnamon, who had inherited the vessel from her grandfather along with a single sentence scrawled on the back of an old map. Follow the stars that do not move, he had written, and you will find the island that was never lost. The crew had followed that sentence for ninety days. They had crossed the glass-flat waters of the Silent Belt, where the air hung so still that the sails drooped like sleeping bats. They had slipped past the whirlpools of the Black Teeth and bargained their way through a fog market of floating boats, where merchants sold bottled thunder and jars of last summer's sunshine. They had run out of salted fish twice and out of patience more often than that. Yet every night, when the lamps were dimmed and the deck was quiet, Sora climbed the mast and searched the sky for the stars that did not move. On the ninety-first night she found them. Three small lights hung in a perfect line above the southern horizon, bright and steady while every other star slid slowly westward. She stared at them for a full minute with her heart pounding against her ribs. Then she scrambled down the rigging so fast that she nearly lost her hat, and she woke the whole crew with a single shout. They steered by those three lights for two days and two nights. On the third dawn the sea began to change. The water turned from grey to green and from green to a pale, impossible turquoise, and schools of silver fish rose beside the hull as if they were showing the way. A warm wind smelled of salt and flowers. Then the lookout, a quiet boy named Pip who rarely spoke at all, pointed one trembling finger at the horizon and whispered that there was land. It rose slowly out of the haze, a ring of white cliffs wrapped around a hidden lagoon. Waterfalls spilled from the rocks in long silver threads, and the cliffs were lined with enormous trees heavy with golden fruit. Birds with tails like comets wheeled in the air above them. The crew stood along the rail in complete silence, afraid that a single word might make the vision vanish. They anchored in the lagoon and rowed ashore through water so clear that they could see every pebble on the bottom. On the beach lay no treasure chest and no pile of gold. Instead they found a long wooden table, set under a canopy of leaves, with eight chairs drawn up around it and a tiny lantern burning at the centre. A note was pinned beneath the lantern, written in her grandfather's careful hand. Sora read it twice, laughed once and then burst into tears. The note said that the island had never been lost, because it had always belonged to whoever was brave enough to look for it. It said that he had left a seat for every friend she would gather along the way. It said that the real map was never made of ink and paper at all, and that the greatest treasure on the sea was a crew who would follow you into the unknown. That evening they feasted on golden fruit and grilled fish, and they sang until the stars came out. The three steady lights shone above the lagoon, patient and bright, as though they had been waiting a very long time for someone to finally arrive.",
  },
  {
    book: "The Clockmaker of Ashgrove",
    author: "Frokey original (fantasy story)",
    text: "In the little town of Ashgrove, where the streets were crooked and the chimneys leaned together like tired old friends, there lived a clockmaker who could repair anything except his own sorrow. His name was Elias Thorn, and his shop stood at the end of Lamplighter Lane, with a copper bell above the door and a thousand ticking clocks on every wall. Children came to stare through the window at the dancing brass figures. Travellers stopped to set their watches by his great gold pendulum. Nobody in town could remember a time when the shop had been silent. Elias worked from dawn until midnight, bent over his bench with a jeweller's glass screwed into one eye. He mended the cuckoo clocks of farmers and the pocket watches of sailors. He wound the enormous tower clock in the market square, and he never charged more than a few copper coins. But on the shelf above his bench stood one small silver clock that he never touched. Its hands had stopped at a quarter past four on a winter afternoon many years before, and since that day it had not moved a single tick. One rainy evening a young girl named Wren slipped into the shop to escape the storm. She was perhaps ten years old, with a patched coat and muddy boots, and she wandered between the clocks with wide, curious eyes. When she reached the shelf above the bench, she stopped. She looked at the silver clock for a long time. Then she asked, in a small clear voice, why it was the only one in the shop that did not sing. Elias set down his tools. For a moment he did not answer. He had never told anyone the story, not even the baker next door who had known him for thirty years. But there was something in the girl's honest face that loosened a knot inside his chest, and so he began to speak. He told her about his wife, who had loved that clock more than any other treasure in the shop. He told her about the afternoon the fever came, and how the hands had stopped at the exact minute he lost her. He told her that he had been afraid ever since that if the clock began to tick again, he would have to admit that time was carrying him away from her. Wren listened without interrupting. When he finished, she climbed onto the stool beside the bench and studied the silver clock with the seriousness of a surgeon. Then she said something that Elias would remember for the rest of his life. A clock that never moves is not remembering anyone, she told him. It is only waiting. Remembering is when the clock keeps going and you carry the person along with you. The clockmaker sat very still. Rain tapped on the window. Somewhere among the hundreds of clocks a cuckoo called the hour and hid again. Slowly he reached up to the shelf, lifted the silver clock down and turned it over in his hands. He opened the back with a tiny key. Inside, the delicate gears were bright and perfectly clean, because he had polished them every year on the same winter afternoon and never once dared to wind the spring. He wound it now. The little hands trembled, caught and began to move. Tick, tick, tick, said the silver clock, as softly as a heartbeat, and the whole shop seemed to breathe out. Elias wiped his eyes with the back of his sleeve and laughed in a cracked, astonished voice. Then he looked up and thanked the girl, who had already gone back to admiring the dancing brass figures. From that evening on, the silver clock stood at the very centre of the shop, ticking quietly among all the others, and the copper bell above the door seemed to ring a little brighter every time a customer came in.",
  },
  {
    book: "Signal from Kepler Station",
    author: "Frokey original (science fiction story)",
    text: "The message arrived at four minutes past midnight, station time, when Doctor Nadia Okafor was alone in the observation ring with a cup of cold coffee and nothing to watch but the slow turning of the stars. Kepler Station hung in the dark a long way past the orbit of Neptune. It had been built to listen, and for eleven years it had listened to nothing at all. Its crew of six had grown used to the silence. They filled it with card games, bad jokes and long video calls that took hours to cross the void, and they had almost forgotten why they had come. Then the receiver array gave a soft chime, and the main screen lit with a single line of pale green light. Nadia stared at it, certain that the instruments had made a mistake. The pattern was too regular for noise and too strange for any machine she knew. It pulsed in groups of primes, two, three, five, seven, eleven, over and over, exactly as a mathematician would write if she were trying to say hello to a stranger across an ocean. She did not wake the others at once. She sat down in front of the console with her heart hammering and ran every test she could think of. The source was not a satellite. It was not a reflection from the old Earth probes, and it was not an error in the array. The signal was coming from a dark patch of sky near a dim red star, nearly four light years away, which meant that someone, or something, had sent it before her grandmother was born. At last she woke the commander. Within an hour the whole crew had gathered around the screen in their sleep clothes, whispering as if the signal might hear them. The engineer wanted to reply immediately. The biologist wanted to wait. The pilot, a quiet man named Teodor who rarely offered an opinion, asked a question that silenced everyone. What if they have been calling for a very long time, he said, and no one has ever answered? The room fell still. Outside the window the stars glittered like frost. Nadia looked at the faces around her, tired and frightened and full of wonder, and she realised that this was the moment they had all trained for without ever believing it would arrive. Whatever they decided, the decision would echo across centuries. Somewhere beneath the fear she felt a bright, almost painful joy. They spent the rest of the night composing the reply. It was shorter than anyone expected. It began with the same sequence of primes, to show that the message had been received. After that came a simple picture, built from a grid of dots, of a small blue planet and six tiny figures standing on its surface with their hands raised. It was not a threat, a plea or a promise. It was only a greeting from a species that had spent its whole history looking up. At dawn, Nadia pressed the transmit key. The array hummed, and the beam of invisible light slipped away into the dark toward the dim red star. The crew stood together at the window and watched the empty sky as if they might see it leave. No one spoke. The coffee had gone completely cold, and the station clock showed the early hours of a brand new day. Nobody on Kepler Station would live long enough to hear the answer. But as the stars wheeled slowly overhead, Nadia felt a quiet certainty settle in her chest. For the first time in all of history, the silence had been broken from both sides.",
  },
  {
    book: "The Quiet Detective of Lantern Street",
    author: "Frokey original (mystery story)",
    text: "Detective Inspector Imogen Vale did not look like the heroine of any story. She was small and soft-spoken, with grey eyes and a battered umbrella, and she liked to eat her lunch on a bench in the park while the pigeons argued around her feet. The younger officers at Lantern Street station sometimes mistook her silence for shyness. The older ones knew better. In twenty years of service she had never lost a case, and she had never once raised her voice. On a foggy Tuesday morning the call came in from the Merrow Gallery, where a famous painting had vanished overnight. The room was locked from the inside, the alarm system had not made a sound and the only witness was a sleepy night guard who swore that he had never left his chair. The gallery owner paced up and down the marble hall wringing his hands. The constables searched every cupboard. Imogen merely stood in the doorway with her umbrella tucked under her arm and looked. She looked at the empty frame, where a faint square of paler wall showed that the painting had hung there for many years. She looked at the polished floor, which held no footprints at all. She looked at the guard's thermos, the owner's trembling fingers and the tall window that had been painted shut a decade earlier. Then she walked slowly around the room and stopped beside a small potted fern in the corner. The fern was healthy and green, but the soil in its pot was dark and damp, and it had been watered that very morning. Imogen crouched, tilted the pot and found a thin line of white dust along the rim. It was plaster, the fine kind used to repair old walls. She straightened and asked the owner a quiet question. When had the gallery last been renovated? The owner blinked. Three weeks ago, he answered. The builders had replaced the back wall of the east room. Imogen nodded as if this were the answer she had expected. She asked to see the builders' records, and within the hour she was standing in the east room, tapping the fresh plaster with the handle of her umbrella and listening to the hollow sound it made. Behind the new wall, wrapped in grey cloth and tucked between two wooden beams, lay the missing painting. It had never left the building at all. Someone had hidden it during the renovation, planning to collect it later in the confusion of a staged robbery, and had counted on the police searching the whole city instead of the gallery's own walls. The thief turned out to be the owner's trusted assistant, a polite young man who had been quietly selling forged copies for years and needed the original to complete his final deception. When Imogen named him, he did not argue. He only asked her how she had known. She answered with a small, tired smile that people who hide things in a hurry always forget the little details. A watered fern, a trace of dust, a wall that was too clean. That evening the fog came down again over Lantern Street, soft and silver beneath the lamps. Imogen walked home slowly with her umbrella swinging at her side. She stopped once to feed a stray cat the last piece of her sandwich. Nobody applauded and nobody thanked her, and that suited her perfectly. She had never needed an audience to be sure that the truth, patiently pursued, always finds its way out into the light.",
  },
];

/* Picks passage numbers for the solo test and for new multiplayer rooms.
   Recently used passages (per browser, per scope) are skipped, so the text is different every time. */
window.TP_nextPassages = function (scope, n, allowed) {
  const all = (scope === "race" ? window.TP_RACE_TEXTS : window.TP_PASSAGES) || [],
    key = "typepilotRecentPassages",
    keep = Math.max(1, Math.min(all.length - 1, 12));
  let store = {};
  try {
    store = JSON.parse(localStorage.getItem(key) || "{}") || {};
  } catch (_) {
    store = {};
  }
  let recent = Array.isArray(store[scope])
    ? store[scope].filter((i) => i < all.length)
    : [];
  const out = [];
  // Optional third argument: only these passage numbers may be picked (the typing test skips punctuation-heavy ones).
  const ok = Array.isArray(allowed) && allowed.length ? new Set(allowed) : null;
  const base = all.map((_, i) => i).filter((i) => !ok || ok.has(i));
  for (let k = 0; k < n; k++) {
    let pool = base.filter((i) => !recent.includes(i) && !out.includes(i));
    if (!pool.length) {
      recent = recent.slice(-Math.floor(keep / 2));
      pool = base.filter((i) => !recent.includes(i) && !out.includes(i));
    }
    if (!pool.length) pool = base.filter((i) => !out.includes(i));
    if (!pool.length) pool = base.slice();
    // Races: first choose HOW MANY LINES the text has (see TP_RACE_LINE_WEIGHTS), then a passage of that length.
    if (scope === "race" && !ok && window.TP_RACE_LINES) {
      const want = window.TP_pickRaceLines(base);
      const fit = (list) => list.filter((i) => window.TP_RACE_LINES[i] === want);
      const exact = fit(base.filter((i) => !recent.includes(i) && !out.includes(i)));
      const any = fit(base.filter((i) => !out.includes(i)));
      pool = exact.length ? exact : any.length ? any : pool;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    out.push(pick);
    recent.push(pick);
    if (recent.length > keep) recent.shift();
  }
  store[scope] = recent;
  try {
    localStorage.setItem(key, JSON.stringify(store));
  } catch (_) {}
  return out;
};

/* ---------- race texts: 2 to 6 lines cut from the passages (races pick 2 to 5 lines, weighted; see TP_RACE_LINE_WEIGHTS) ----------
   The solo typing test uses whole passages (some run to 50 lines). A race uses a piece of 2 to 6 lines (about 160-480 characters):
   a short passage is one piece, a long passage is cut into several pieces at sentence ends. The pieces are built the same way on
   every device from the passage list alone, so a room only needs to store the piece NUMBER (and its length, which every joiner checks).
   Piece numbers follow the passage order, so adding passages at the end never changes an existing number. */
window.TP_RACE_MAX = 480;
window.TP_RACE_TEXTS = (function () {
  const MAX = window.TP_RACE_MAX, out = [];
  const hash = (a, b) => { let h = (a * 2654435761 + b * 40503 + 12345) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; return (h ^ (h >>> 15)) >>> 0; };
  const sentencesOf = (t) => (t.match(/[^.!?]+[.!?]+[)"']*\s*|[^.!?]+$/g) || [t]).map((s) => s.trim()).filter(Boolean);
  // a sentence longer than the limit is cut at a word boundary (rare)
  const splitLong = (s) => { const r = []; while (s.length > MAX) { let k = s.lastIndexOf(" ", Math.floor(MAX * 0.8)); if (k < 80) k = MAX; r.push(s.slice(0, k).trim()); s = s.slice(k).trim(); } if (s) r.push(s); return r; };
  (window.TP_PASSAGES || []).forEach((p, i) => {
    const text = String(p.text || "").replace(/\s+/g, " ").trim();
    if (text.length <= MAX) { out.push({ book: p.book, author: p.author, text, from: i }); return; }
    const sents = [].concat(...sentencesOf(text).map(splitLong)), total = text.length;
    const n = Math.max(2, Math.round(total / 330));
    const w = Array.from({ length: n }, (_, k) => 0.7 + (hash(i, k) % 61) / 100), wsum = w.reduce((a, b) => a + b, 0);
    let cut = 0, k = 0, cur = [], curLen = 0, goal = (total * w[0]) / wsum;
    sents.forEach((s, idx) => {
      const add = (cur.length ? 1 : 0) + s.length, last = idx === sents.length - 1;
      // close the piece when this sentence would carry it too far past its goal (or past the limit)
      if (cur.length && k < n - 1 && (curLen + add > MAX || Math.abs(curLen + add - goal) > Math.abs(curLen - goal))) {
        out.push({ book: p.book, author: p.author, text: cur.join(" "), from: i });
        cut += curLen + 1; k++; goal = (total * w[k]) / wsum; cur = []; curLen = 0;
      }
      const add2 = (cur.length ? 1 : 0) + s.length;
      if (cur.length && curLen + add2 > MAX) { out.push({ book: p.book, author: p.author, text: cur.join(" "), from: i }); cur = []; curLen = 0; }
      cur.push(s); curLen += (cur.length > 1 ? 1 : 0) + s.length;
      if (last) out.push({ book: p.book, author: p.author, text: cur.join(" "), from: i });
    });
  });
  return out;
})();

/* ---------- how long a race text is, in lines ----------
   A piece is shown at about 80 characters per line, so lines = ceil(characters / 80). Races used to pick any piece with equal
   chance, which showed 5 and 6 line texts far too often. Now the line count is drawn first with these weights:
   4 lines (most often) > 3 lines > 5 lines > 2 lines. 6 line pieces are not used for races. Piece NUMBERS are unchanged. */
window.TP_RACE_LINE_WEIGHTS = { 4: 40, 3: 30, 5: 20, 2: 10 };
window.TP_RACE_LINES = window.TP_RACE_TEXTS.map((t) => Math.max(2, Math.ceil(String(t.text).length / 80)));
window.TP_pickRaceLines = function (candidates) {
  const W = window.TP_RACE_LINE_WEIGHTS, have = {};
  (candidates || []).forEach((i) => { have[window.TP_RACE_LINES[i]] = 1; });
  const keys = Object.keys(W).filter((k) => have[k]);
  if (!keys.length) return null;
  let r = Math.random() * keys.reduce((a, k) => a + W[k], 0);
  for (const k of keys) { r -= W[k]; if (r < 0) return Number(k); }
  return Number(keys[keys.length - 1]);
};

/* ---------- typing test text: light on punctuation and capitals ----------
   Multiplayer keeps the original passages (rooms store only the passage number). The solo typing test uses only passages that read
   cleanly without much punctuation, and lightly simplifies them: no quotes, brackets, dashes, colons, semicolons or exclamation /
   question marks; at most one comma per sentence; capitals only at the start of a sentence and for the word "I". */
window.TP_TEST_MAX_PUNCT = 3.0; // punctuation marks per 100 characters in the original passage
window.TP_testEligible = function (p, o) {
  const t = String((p && p.text) || "");
  if (!t) return false;
  if (/\d/.test(t)) return false; // dates and numbers
  if (o && o.punctuation) return true; // with Punctuation on, quotes, dashes and brackets are part of the exercise
  if (/["\u201c\u201d()\[\]]/.test(t)) return false; // dialogue and brackets
  if (/\b(Mr|Mrs|Ms|Dr|St)\./.test(t)) return false; // titles make the capital and full-stop rules messy
  if (/Christmas/.test(t)) return false;
  const punct = (t.match(/[^\w\s]/g) || []).length;
  return (punct / t.length) * 100 <= window.TP_TEST_MAX_PUNCT;
};
window.TP_testPassages = function (o) {
  const all = window.TP_PASSAGES || [], out = [];
  all.forEach((p, i) => { if (window.TP_testEligible(p, o)) out.push(i); });
  return out.length >= 8 ? out : all.map((_, i) => i); // never leave the test without text
};
/* TP_simplify(text, { capitals, punctuation }): the typing-test text.
   Both off (default): the light text described above. Capitals on: the passage keeps its capital letters (names, places, titles,
   the word "I", sentence starts), exactly where English spelling rules put them. Punctuation on: commas, full stops, question and
   exclamation marks, colons, semicolons, quotation marks, brackets and hyphens stay where the author put them; dashes become
   " - " so every mark can be typed on a normal keyboard. With punctuation on and capitals off, only sentence starts and "I" are capitals. */
window.TP_simplify = function (text, o) {
  o = o || {};
  const caps = !!o.capitals, punc = !!o.punctuation;
  let t = String(text || "")
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"')
    .replace(/\s*[\u2014\u2013]\s*/g, punc ? " - " : " ").replace(/\s+-+\s+/g, punc ? " - " : " ");
  const upFirst = (s) => s.replace(/^(["'(]*)([a-z])/, (m, q, c) => q + c.toUpperCase());
  const fixI = (s) => s.replace(/\bi\b(?=$|[\s',.!?;:)"-])/g, "I");
  if (punc) {
    t = t.replace(/\s+/g, " ").trim();
    if (caps) return t;
    let start = true;
    return t.split(" ").map((w) => {
      const keepCap = start && /^["'(]*[A-Z]/.test(w); // a word that really begins a sentence keeps its capital
      start = /[.!?]["')]*$/.test(w);
      const lower = fixI(w.toLowerCase());
      return keepCap ? upFirst(lower) : lower;
    }).join(" ");
  }
  t = t
    .replace(/["()\[\]]/g, "")
    .replace(/\s*[;:]\s*/g, ", ")
    .replace(/[!?]+/g, ".")
    .replace(/(^|[\s])'(?=\w)/g, "$1") // opening single quote marks (apostrophes inside words stay)
    .replace(/(\w)'(?=\s|$|[.,])/g, (m, c) => (c === "s" ? m : c)); // closing single quote marks
  // split into sentences, keep a single comma per sentence (when the sentence is long enough), lower-case the rest unless Capitals is on
  const parts = t.split(/(?<=\.)\s+/).map((s) => s.trim()).filter(Boolean);
  const out = parts.map((s) => {
    s = s.replace(/\.+$/, "");
    const words = s.split(/\s+/);
    let kept = false;
    const cleaned = words.map((w, i) => {
      const hasComma = /,$/.test(w);
      let b = w.replace(/[,.]+$/, "");
      if (hasComma && !kept && i >= 4 && i < words.length - 3) { kept = true; b += ","; }
      if (!caps) b = b.toLowerCase().replace(/^i(?=$|')/, "I");
      return b;
    });
    let line = cleaned.join(" ").replace(/\s+/g, " ").trim();
    line = line.charAt(0).toUpperCase() + line.slice(1);
    return line + ".";
  });
  return out.join(" ").trim();
};
