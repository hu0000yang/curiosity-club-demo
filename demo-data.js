/* 体验版演示数据（虚构）
 * ---------------------------------------------------------------
 * 这份数据只服务于 GitHub Pages / 静态托管上的体验版。
 * - 不含任何真实儿童档案、真实进度、真实对话记录；
 * - 不含 API 密钥、代理配置、访问令牌；
 * - 与本地完整版本的数据目录完全独立，本地版本不读取本文件。
 * 世界配置与本地完整版保持一致，只是改为前端可直接读取。
 */
(function (global) {
  'use strict';

  global.DEMO_PROFILE = {
    meta: {
      version: 'demo-1',
      source_files: [],
      source_updated_at: '',
      rule: '体验版演示数据：全部字段为虚构，仅用于查看界面与交互，不代表任何真实儿童。'
    },
    child: {
      alias: '阿禾',
      real_name: '',
      age: 9,
      grade: '三年级（演示）',
      city: '',
      interests: ['会发光的小东西', '自己编的故事', '水里的动物'],
      strengths: [],
      support: [],
      avoid: []
    },
    curriculum: {
      textbook: {
        '语文': '某版（演示）',
        '数学': '某版（演示）',
        '英语': '某版（演示）',
        '科学': '某版（演示）'
      },
      position: {
        '语文': '第三单元',
        '数学': '第五单元',
        '英语': '第一单元',
        '科学': '第六单元'
      },
      subjects: {},
      notes: []
    },
    guidance: {},
    data_policy: {
      outbound_whitelist: ['alias', 'age', 'grade', 'interests'],
      never_send: ['real_name', 'school', 'address', '完整档案原文']
    }
  };

  global.DEMO_WORLD = {
    id: 'ember',
    name: '余烬图书馆',
    tagline: '一座每天夜里都会重新排列书架的图书馆',
    entry_hint: '门缝里有暖色的光，像有人在里面点了一盏灯。',
    rules: [
      '这里的书会记住读过它的人，但不一定愿意被读第二遍。',
      '可以问守夜人任何问题，也可以不回答他的问题。',
      '每离开一次，图书馆会悄悄换掉一间屋子的样子。'
    ],
    palette: { sky: ['#0a0f1e', '#16233c'], accent: '#e3a661', glow: '#f0c48a' },
    items: {
      i_libcard: {
        name: '无名借书卡',
        text: '不知道是谁的借书卡，名字被擦掉了，只剩一个日期',
        props: ['纸质', '能打开需要卡的门', '守夜人可能认得它'],
        uses: {
          atrium: {
            narration: '你把借书卡递过去。阿灰盯着那张卡看了很久，手指在空着的名字上停了一下。',
            effect: { clue: { id: 'c_keeper_card', text: '阿灰说：这张卡是那本书自己的，它借过自己一次' }, relation: 1 }
          }
        }
      },
      i_stardust: {
        name: '一粒星屑',
        text: '从灯罩缝里掉下来的小光点，放在手心里是温的',
        props: ['会发光', '温度比手心高一点', '可能照得亮很黑的地方'],
        uses: {
          archive: { narration: '你把星屑举高。光很小，但足够把最近的一排书架照亮，灰尘在光里慢慢转。', effect: { flag: 'archive_lit' } },
          greenhouse: { narration: '你把星屑放在花盆边上。土里有什么东西轻轻动了一下，像是被暖到了。', effect: { flag: 'soil_warm' } }
        }
      },
      i_compass: {
        name: '会转圈的罗盘',
        text: '不指北，只指向你心里正在想的地方',
        props: ['不指北', '会自己转', '指的方向是墙'],
        uses: {
          maproom: { narration: '罗盘转了三圈，停在一面看起来没有缝的墙上。你伸手一推，墙里弹出一个很浅的抽屉。', effect: { flag: 'drawer_opened' } },
          archive: { narration: '罗盘指向书架最里面那一层。那里空着一格，灰尘保留着一本书的形状。', effect: { flag: 'book_spotted' } },
          greenhouse: { narration: '罗盘指着空花盆。它转得比平时慢，像在犹豫要不要指下去。', effect: { clue: { id: 'c_pot_point', text: '罗盘指着空花盆，土里好像埋着什么东西' } } }
        }
      },
      i_seed: {
        name: '会唱歌的种子',
        text: '贴在耳朵边能听见很轻的调子，只有一句，反复地唱',
        props: ['会唱歌', '是种子', '需要在土里才能长出东西'],
        uses: {
          greenhouse: {
            narration: '你把种子放进花盆，盖上土。调子没有停，反而从土里传出来，越来越清楚——然后土面裂开一条缝，露出一小截铜色的东西。',
            effect: { item: { id: 'i_goldkey', name: '铜色小钥匙', text: '从花盆里长出来的钥匙，齿上还沾着土', props: ['能打开某扇门', '是从土里长出来的'] }, flag: 'seed_planted' }
          }
        }
      },
      i_goldkey: {
        name: '铜色小钥匙',
        text: '从花盆里长出来的钥匙，齿上还沾着土',
        props: ['能打开某扇门', '是从土里长出来的'],
        uses: {}
      }
    },
    places: [
      {
        id: 'atrium',
        name: '穹顶大厅',
        desc: '穹顶高得看不到边，空气里飘着纸和灰尘混在一起的味道。正中间有一张很大的借阅台，台后挂着一盏忽明忽暗的吊灯。',
        twists: [
          '书架比记忆里往左挪了一整排，露出一条以前没有的窄道。',
          '吊灯今天亮得格外认真，把地板照出一圈一圈的纹路。',
          '地板上多了一小堆沙，像是从别的地方带进来的。'
        ],
        gate: null,
        objects: [
          {
            id: 'desk', name: '借阅台', kind: 'item', shape: 'desk', x: 62, y: 66,
            hint: '台面上压着一张卡片，边角被反复摸得发亮。',
            yields: { item: 'i_libcard' },
            narration: '你掀开压着的铜镇纸。借书卡上的名字被擦掉了，只剩下一个日期，笔迹很轻，像是怕被人看见。'
          },
          {
            id: 'lamp', name: '会呼吸的吊灯', kind: 'item', shape: 'lamp', x: 50, y: 34,
            hint: '灯罩一明一暗，节奏像有人在慢慢呼吸。',
            yields: { item: 'i_stardust' },
            narration: '你伸手接住灯罩缝里落下的一点光。它没有熄灭，安安稳稳躺在你手心，像一颗很小的、还在打盹的星星。'
          },
          {
            id: 'shelf', name: '高到看不见顶的书架', kind: 'clue', shape: 'shelf', x: 80, y: 52,
            hint: '最下面一层空了一格，灰尘的形状像一本书。',
            yields: {
              clue: { id: 'c_missing', text: '有一本书被拿走了，位置还空着，没有人补上' },
              event: { id: 'e_missing_book', text: '找到那本没有名字的书，把它放回原来的位置', closed_by: ['book_returned'] }
            },
            narration: '空位上的灰尘保留着一本书的形状。你把手按上去，灰没有散——它好像还在等那本书回来。'
          }
        ],
        exits: ['maproom'],
        character: {
          id: 'keeper', name: '守夜人阿灰', goal: '把一本没有名字的书放回原处',
          line: '你来得正好。我找了很久，也没找到它该待的那一层。',
          line_warm: '你又来了。我这两天没睡好，一直在想那本书会去哪儿。',
          line_done: '它回来了。原来它一直想回到有人读它的地方。',
          talk_clue: { id: 'c_keeper_word', text: '守夜人说，那本书不是丢了，是自己走开的' }
        }
      },
      {
        id: 'maproom',
        name: '地图室',
        desc: '四面墙都是抽屉，每个抽屉外面贴着一张手绘地图。屋子中间有一张矮桌，桌上摊着一张还在慢慢变色的海图。',
        twists: [
          '有一张地图上的海岸线，比你记得的往东多出了一小块。',
          '矮桌被挪到了窗下，海图上多了一道还没干的墨。',
          '抽屉里传出很轻的沙沙声，像纸在互相说话。'
        ],
        gate: { items: ['i_libcard'], clues: [], flags: [], hint: '门上钉着一块铜牌：持借书卡者入。门缝里没有光。' },
        objects: [
          {
            id: 'compass', name: '自己会走的罗盘', kind: 'item', shape: 'compass', x: 34, y: 62,
            hint: '指针不指北，一直在慢慢转圈。',
            yields: { item: 'i_compass' },
            narration: '你拿起罗盘。它在你手里转了三圈，最后停下来，指着一个方向——不是门的方向，是墙的方向。'
          },
          {
            id: 'seachart', name: '褪色的海图', kind: 'clue', shape: 'chart', x: 58, y: 70,
            hint: '海图边缘画着一条没有名字的航线。',
            yields: { clue: { id: 'c_seachart', text: '海图的航线通向一间玻璃屋顶的屋子，终点被折进了纸的夹层' } },
            narration: '你把海图凑近灯。航线的尽头画着一间玻璃屋顶的屋子，折痕正好压在入口上。'
          },
          {
            id: 'drawer', name: '没有缝的墙', kind: 'item', shape: 'drawer', x: 79, y: 46,
            hint: '墙上看不出抽屉，只有一块颜色略深的方形。',
            locked: { items: ['i_compass'], flags: ['drawer_opened'], hint: '这面墙没有把手。也许需要什么能指方向的东西。' },
            yields: { clue: { id: 'c_note', text: '抽屉里只有一张字条：别把它放回原来的那一层——阿灰' } },
            narration: '抽屉很浅，里面只有一张字条，字迹很急：「别把它放回原来的那一层。」落款是阿灰。'
          }
        ],
        exits: ['atrium', 'greenhouse', 'archive'],
        character: null
      },
      {
        id: 'greenhouse',
        name: '种子温室',
        desc: '玻璃顶上结着一层薄薄的雾。屋里没有花，只有很多空花盆，和一个倒着长的树——根在天花板上，叶子垂到地面。',
        twists: [
          '有一粒种子在你进门时轻轻响了一声，像打了个招呼。',
          '空花盆里的土是湿的，可这里已经很久没下过雨。',
          '倒着长的树多长出了一片叶子，正好垂到你手边。'
        ],
        gate: { items: [], clues: ['c_seachart'], flags: [], hint: '温室的门被雾糊住了，看不见里面。得先知道它在哪。' },
        objects: [
          {
            id: 'seed', name: '会唱歌的种子', kind: 'item', shape: 'seed', x: 36, y: 68,
            hint: '一粒种子在花盆边上轻轻震动。',
            yields: { item: 'i_seed' },
            narration: '你把种子贴在耳边。里面真的有一句很轻的调子，反复地唱，像是忘了下一句该怎么接。'
          },
          {
            id: 'tree', name: '倒着长的树', kind: 'clue', shape: 'tree', x: 66, y: 40,
            hint: '树根在天花板上，叶子垂到地面。',
            yields: { clue: { id: 'c_tree', text: '这棵树的根朝着天空长，据说它记得所有被埋起来的东西' } },
            narration: '你摸了摸垂下来的叶子。叶子背面有一行很浅的刻痕：根朝上，是因为它在往下找东西。'
          },
          {
            id: 'pot', name: '石桌上的空花盆', kind: 'event', shape: 'pot', x: 50, y: 76,
            hint: '花盆是空的，但土被认真地翻过。',
            locked: { items: ['i_seed'], flags: ['seed_planted'], hint: '土翻好了，还缺一粒种子。' },
            yields: { event: { id: 'e_plant', text: '有人留了一个空花盆，土已经翻好，在等一粒种子', closed_by: ['seed_planted'] } },
            narration: '土被翻得很松，边上还放着一把小铲子。像是有人准备好了一切，只是还没决定要种什么。'
          }
        ],
        exits: ['maproom'],
        character: {
          id: 'keeper', name: '守夜人阿灰', goal: '把一本没有名字的书放回原处',
          line: '你也找到这里来了。这间屋子，我每次来都不太一样。',
          line_warm: '你手里那个东西……我好像在哪儿见过。',
          line_done: '听说书回来了。我今天终于能睡一会儿。',
          talk_clue: { id: 'c_keeper_plant', text: '守夜人说，空花盆是留给那本走开的书的' }
        }
      },
      {
        id: 'archive',
        name: '地下书库',
        desc: '一扇很矮的门后面，是一条往下走的石阶。书架一直排到看不见的地方，最里面那一层空着一格。这里没有灯。',
        twists: [
          '石阶上有一层新的灰，像有人刚走下去。',
          '最里面那一格今天不空了，放着一样被布盖住的东西。',
          '你听见很轻的翻页声，可这里一个人也没有。'
        ],
        gate: { items: ['i_goldkey', 'i_stardust'], clues: [], flags: [], hint: '门上有两个孔：一个钥匙孔，一个很小、能透光的圆孔。里面太黑了。' },
        objects: [
          {
            id: 'book', name: '没有名字的书', kind: 'book', shape: 'book', x: 50, y: 46,
            hint: '书架最里面那一格，放着一本没有书名的书。',
            yields: {
              clue: { id: 'c_book', text: '书的扉页上写着：读我的人，会记得我；我会记得读我的人' },
              flag: 'book_found'
            },
            narration: '你把书抽出来。封面没有字，翻开第一页，只有一句话：读我的人，会记得我；我会记得读我的人。'
          },
          {
            id: 'shelfback', name: '空着的那一格', kind: 'clue', shape: 'shelf', x: 76, y: 60,
            hint: '书架深处空着一格，灰尘保留着书的形状。',
            yields: { clue: { id: 'c_slot', text: '空位和手里这本书一样宽，位置就在最里面一层' } },
            narration: '空位刚好和这本书一样宽。你把它放进去，灰尘轻轻散开，像有人松了一口气。'
          }
        ],
        exits: ['maproom'],
        character: null
      }
    ],
    events: [
      {
        id: 'e_book_back',
        when: { items: ['i_libcard'], clues: ['c_book'], flags: ['book_found'], relation: { keeper: 2 }, place: 'archive' },
        then: {
          flag: 'book_returned',
          narration: '书回到那一格的时候，整间书库的灰都落了下来。楼上传来椅子挪动的声音——阿灰站起来了。',
          clue: { id: 'c_returned', text: '书回到了最里面那一层，图书馆今晚没有再重新排列' },
          say: {
            name: '守夜人阿灰',
            from: '楼上',
            text: '「……它回来了。」阿灰的声音从楼梯口传下来，停了一下，「原来它一直想回到有人读它的地方。谢谢你。」'
          }
        }
      }
    ],
    flag_labels: {
      drawer_opened: '墙里的抽屉弹开了',
      seed_planted: '花盆里长出了东西',
      book_found: '找到了那本没有名字的书',
      book_spotted: '书架深处空着的那一格被找到了',
      book_returned: '书放回了最里面那一层',
      archive_lit: '最近的一排书架被照亮了',
      soil_warm: '花盆里的土暖了起来',
      asked_keeper: '阿灰注意到你了'
    },
    event_done: {
      book_returned: '把那本没有名字的书放回了最里面那一层',
      seed_planted: '把一粒种子种进了空花盆'
    },
    allowed_flags: ['drawer_opened', 'seed_planted', 'book_found', 'book_returned', 'archive_lit', 'soil_warm', 'asked_keeper']
  };
})(window);
