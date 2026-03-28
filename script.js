(() => {
      const SUITS = [
        { symbol: '♠', color: 'black' },
        { symbol: '♥', color: 'red' },
        { symbol: '♦', color: 'red' },
        { symbol: '♣', color: 'black' }
      ];
      const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
      const CHIP_VALUES = [5, 10, 25, 100, 500];

      const state = {
        bankroll: 2000,
        currentBet: 25,
        editingBet: 25,
        roundActive: false,
        roundSettled: false,
        phase: 'idle',
        deck: [],
        dealer: { cards: [], hidden: true },
        hands: [],
        activeHandIndex: 0,
        message: { main: '', sub: '', visible: false },
        stats: {
          rounds: 0,
          wins: 0,
          losses: 0,
          pushes: 0,
          blackjacks: 0,
          bestBankroll: 2000,
          biggestWin: 0
        }
      };

      const el = {
        dealerZone: document.getElementById('dealerZone'),
        playerZone: document.getElementById('playerZone'),
        playerLabel: document.getElementById('playerLabel'),
        dealerLabel: document.getElementById('dealerLabel'),
        betStack: document.getElementById('betStack'),
        roundMessage: document.getElementById('roundMessage'),
        messageMain: document.getElementById('messageMain'),
        messageSub: document.getElementById('messageSub'),
        bankrollValue: document.getElementById('bankrollValue'),
        betPillValue: document.getElementById('betPillValue'),
        actionControls: document.getElementById('actionControls'),
        bottomNote: document.getElementById('bottomNote'),
        betSheet: document.getElementById('betSheet'),
        statsSheet: document.getElementById('statsSheet'),
        sheetBackdrop: document.getElementById('sheetBackdrop'),
        betSheetValue: document.getElementById('betSheetValue'),
        floatingChip: document.getElementById('floatingChip'),
        betChipGrid: document.getElementById('betChipGrid'),
        statsList: document.getElementById('statsList'),
        editBetBtn: document.getElementById('editBetBtn'),
        chipsBtn: document.getElementById('chipsBtn'),
        statsBtn: document.getElementById('statsBtn'),
        saveBetBtn: document.getElementById('saveBetBtn')
      };

      function formatNumber(value) {
        return new Intl.NumberFormat('en-US').format(value);
      }

      function createDeck() {
        const deck = [];
        for (let d = 0; d < 6; d++) {
          for (const suit of SUITS) {
            for (const rank of RANKS) {
              deck.push({ rank, suit: suit.symbol, color: suit.color });
            }
          }
        }
        shuffle(deck);
        return deck;
      }

      function shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [array[i], array[j]] = [array[j], array[i]];
        }
      }

      function drawCard() {
        if (state.deck.length < 52) {
          state.deck = createDeck();
        }
        return state.deck.pop();
      }

      function cardValue(card) {
        if (!card) return 0;
        if (card.rank === 'A') return 11;
        if (['K', 'Q', 'J'].includes(card.rank)) return 10;
        return Number(card.rank);
      }

      function handValue(cards) {
        let total = 0;
        let aces = 0;
        for (const card of cards) {
          total += cardValue(card);
          if (card.rank === 'A') aces += 1;
        }
        while (total > 21 && aces > 0) {
          total -= 10;
          aces -= 1;
        }
        const soft = cards.some(c => c.rank === 'A') && total <= 21 && cards.reduce((sum, c) => sum + cardValue(c), 0) !== total;
        return { total, soft };
      }

      function displayScore(cards) {
        const { total, soft } = handValue(cards);
        if (soft && total <= 21) {
          return `${total - 10}/${total}`;
        }
        return String(total);
      }

      function isBlackjack(cards) {
        return cards.length === 2 && handValue(cards).total === 21;
      }

      function canSplit(hand) {
        if (!hand || hand.cards.length !== 2 || hand.finished) return false;
        if (state.bankroll < hand.bet) return false;
        const [a, b] = hand.cards;
        const va = a.rank === 'A' ? 11 : ['K', 'Q', 'J', '10'].includes(a.rank) ? 10 : Number(a.rank);
        const vb = b.rank === 'A' ? 11 : ['K', 'Q', 'J', '10'].includes(b.rank) ? 10 : Number(b.rank);
        return va === vb;
      }

      function canDouble(hand) {
        return !!hand && hand.cards.length === 2 && !hand.finished && !hand.doubled && state.bankroll >= hand.bet;
      }

      function activeHand() {
        return state.hands[state.activeHandIndex] || null;
      }

      function setMessage(main = '', sub = '', visible = false) {
        state.message = { main, sub, visible };
      }

      function clearMessage() {
        setMessage('', '', false);
      }

      function startRound() {
        if (state.roundActive) return;
        if (state.currentBet < 5) return;
        if (state.currentBet > state.bankroll) {
          setMessage('Need chips', 'Lower the bet or add chips', true);
          render();
          return;
        }

        state.roundActive = true;
        state.roundSettled = false;
        state.phase = 'player';
        clearMessage();
        state.bankroll -= state.currentBet;
        state.dealer = { cards: [], hidden: true };
        state.hands = [{ cards: [], bet: state.currentBet, finished: false, result: '', doubled: false, blackjack: false, surrendered: false, payout: 0 }];
        state.activeHandIndex = 0;

        dealInitialCards();
        checkNaturals();
        render();
      }

      function dealInitialCards() {
        state.hands[0].cards.push(drawCard());
        state.dealer.cards.push(drawCard());
        state.hands[0].cards.push(drawCard());
        state.dealer.cards.push(drawCard());
      }

      function checkNaturals() {
        const playerBJ = isBlackjack(state.hands[0].cards);
        const dealerBJ = isBlackjack(state.dealer.cards);
        state.hands[0].blackjack = playerBJ;

        if (playerBJ || dealerBJ) {
          state.dealer.hidden = false;
          if (playerBJ && dealerBJ) {
            state.hands[0].result = 'push';
            state.hands[0].finished = true;
            state.hands[0].payout = state.hands[0].bet;
            state.bankroll += state.hands[0].bet;
            state.stats.pushes += 1;
            setMessage('Push', 'Both have blackjack', true);
          } else if (playerBJ) {
            const win = Math.floor(state.hands[0].bet * 1.5);
            state.hands[0].result = 'blackjack';
            state.hands[0].finished = true;
            state.hands[0].payout = state.hands[0].bet + win;
            state.bankroll += state.hands[0].bet + win;
            state.stats.wins += 1;
            state.stats.blackjacks += 1;
            state.stats.biggestWin = Math.max(state.stats.biggestWin, win);
            setMessage('Blackjack', `+${formatNumber(win)}`, true);
          } else {
            state.hands[0].result = 'lose';
            state.hands[0].finished = true;
            state.hands[0].payout = 0;
            state.stats.losses += 1;
            setMessage('Dealer blackjack', `-${formatNumber(state.hands[0].bet)}`, true);
          }

          finishRound();
        }
      }

      function hit() {
        if (!state.roundActive || state.phase !== 'player') return;
        const hand = activeHand();
        if (!hand || hand.finished) return;
        hand.cards.push(drawCard());
        const score = handValue(hand.cards).total;
        if (score > 21) {
          hand.finished = true;
          hand.result = 'bust';
          advanceAfterPlayerAction();
        }
        render();
      }

      function stand() {
        if (!state.roundActive || state.phase !== 'player') return;
        const hand = activeHand();
        if (!hand) return;
        hand.finished = true;
        if (!hand.result) hand.result = 'stand';
        advanceAfterPlayerAction();
        render();
      }

      function doubleDown() {
        if (!state.roundActive || state.phase !== 'player') return;
        const hand = activeHand();
        if (!canDouble(hand)) return;
        state.bankroll -= hand.bet;
        hand.bet *= 2;
        hand.doubled = true;
        hand.cards.push(drawCard());
        const total = handValue(hand.cards).total;
        hand.finished = true;
        if (total > 21) hand.result = 'bust';
        advanceAfterPlayerAction();
        render();
      }

      function splitHand() {
        if (!state.roundActive || state.phase !== 'player') return;
        const hand = activeHand();
        if (!canSplit(hand)) return;

        state.bankroll -= hand.bet;
        const [cardA, cardB] = hand.cards;
        const newHandA = {
          cards: [cardA, drawCard()],
          bet: hand.bet,
          finished: false,
          result: '',
          doubled: false,
          blackjack: false,
          surrendered: false,
          payout: 0
        };
        const newHandB = {
          cards: [cardB, drawCard()],
          bet: hand.bet,
          finished: false,
          result: '',
          doubled: false,
          blackjack: false,
          surrendered: false,
          payout: 0
        };

        state.hands.splice(state.activeHandIndex, 1, newHandA, newHandB);

        if (isBlackjack(newHandA.cards)) {
          newHandA.blackjack = false;
        }
        if (isBlackjack(newHandB.cards)) {
          newHandB.blackjack = false;
        }
        render();
      }

      function surrender() {
        if (!state.roundActive || state.phase !== 'player') return;
        const hand = activeHand();
        if (!hand || hand.cards.length !== 2 || state.hands.length > 1) return;
        hand.finished = true;
        hand.surrendered = true;
        hand.result = 'surrender';
        const refund = Math.floor(hand.bet / 2);
        hand.payout = refund;
        state.bankroll += refund;
        advanceAfterPlayerAction();
        render();
      }

      function advanceAfterPlayerAction() {
        let index = state.activeHandIndex;
        while (index < state.hands.length && state.hands[index].finished) index += 1;
        if (index < state.hands.length) {
          state.activeHandIndex = index;
          return;
        }
        state.phase = 'dealer';
        playDealer();
      }

      function playDealer() {
        state.dealer.hidden = false;
        while (true) {
          const value = handValue(state.dealer.cards);
          if (value.total < 17) {
            state.dealer.cards.push(drawCard());
            continue;
          }
          if (value.total === 17 && value.soft) {
            break;
          }
          break;
        }
        settleRound();
        finishRound();
        render();
      }

      function settleRound() {
        const dealerScore = handValue(state.dealer.cards).total;
        const dealerBust = dealerScore > 21;
        let totalNet = 0;
        let winsThisRound = 0;
        let pushesThisRound = 0;
        let lossesThisRound = 0;

        state.hands.forEach(hand => {
          if (hand.result === 'bust') {
            hand.payout = 0;
            lossesThisRound += 1;
            return;
          }
          if (hand.result === 'surrender') {
            lossesThisRound += 1;
            totalNet -= Math.ceil(hand.bet / 2);
            return;
          }

          const playerScore = handValue(hand.cards).total;
          let winAmount = 0;

          if (dealerBust || playerScore > dealerScore) {
            hand.result = 'win';
            hand.payout = hand.bet * 2;
            state.bankroll += hand.bet * 2;
            winAmount = hand.bet;
            totalNet += winAmount;
            winsThisRound += 1;
          } else if (playerScore === dealerScore) {
            hand.result = 'push';
            hand.payout = hand.bet;
            state.bankroll += hand.bet;
            pushesThisRound += 1;
          } else {
            hand.result = 'lose';
            hand.payout = 0;
            lossesThisRound += 1;
            totalNet -= hand.bet;
          }
        });

        state.stats.wins += winsThisRound;
        state.stats.pushes += pushesThisRound;
        state.stats.losses += lossesThisRound;
        state.stats.biggestWin = Math.max(state.stats.biggestWin, Math.max(0, totalNet));

        if (winsThisRound > 0 && lossesThisRound === 0 && pushesThisRound === 0) {
          setMessage('You win', `+${formatNumber(Math.max(0, totalNet))}`, true);
        } else if (lossesThisRound > 0 && winsThisRound === 0 && pushesThisRound === 0) {
          setMessage('Dealer wins', `-${formatNumber(Math.abs(totalNet))}`, true);
        } else if (pushesThisRound === state.hands.length) {
          setMessage('Push', 'No chips change hands', true);
        } else {
          const sign = totalNet >= 0 ? '+' : '-';
          setMessage('Round settled', `${sign}${formatNumber(Math.abs(totalNet))}`, true);
        }
      }

      function finishRound() {
        state.roundActive = false;
        state.roundSettled = true;
        state.phase = 'settled';
        state.stats.rounds += 1;
        state.stats.bestBankroll = Math.max(state.stats.bestBankroll, state.bankroll);

        if (state.bankroll <= 0) {
          setMessage('Out of chips', 'Use Get Chips to keep playing', true);
        }
      }

      function resetTable() {
        state.roundActive = false;
        state.roundSettled = false;
        state.phase = 'idle';
        state.dealer = { cards: [], hidden: true };
        state.hands = [];
        state.activeHandIndex = 0;
        clearMessage();
        render();
      }

      function addChips() {
        state.bankroll += 500;
        state.stats.bestBankroll = Math.max(state.stats.bestBankroll, state.bankroll);

        if (!state.roundActive) {
          setMessage('Chips added', '+500', true);
        }
        render();
      }

      function openSheet(sheet) {
        el.sheetBackdrop.classList.add('show');
        sheet.classList.add('show');
        sheet.setAttribute('aria-hidden', 'false');
      }

      function closeSheet(sheet) {
        sheet.classList.remove('show');
        sheet.setAttribute('aria-hidden', 'true');
        if (!document.querySelector('.sheet.show')) {
          el.sheetBackdrop.classList.remove('show');
        }
      }

      function closeAllSheets() {
        closeSheet(el.betSheet);
        closeSheet(el.statsSheet);
      }

      function openBetSheet() {
        if (state.roundActive) return;
        state.editingBet = state.currentBet;
        syncBetSheet();
        openSheet(el.betSheet);
      }

      function openStatsSheet() {
        renderStats();
        openSheet(el.statsSheet);
      }

      function syncBetSheet() {
        el.betSheetValue.textContent = String(state.editingBet).padStart(2, '0').slice(-Math.max(2, String(state.editingBet).length));
        el.floatingChip.textContent = state.editingBet;
      }

      function adjustEditingBet(amount) {
        const next = state.editingBet + amount;
        if (next < 5) {
          state.editingBet = 5;
        } else if (next > state.bankroll) {
          state.editingBet = state.bankroll > 0 ? state.bankroll : 5;
        } else {
          state.editingBet = next;
        }
        syncBetSheet();
      }

      function saveBet() {
        state.currentBet = Math.max(5, Math.min(state.editingBet, state.bankroll || 5));
        closeSheet(el.betSheet);
        render();
      }

      function renderCard(card, hidden = false) {
        if (hidden) {
          return '<div class="card back" aria-hidden="true"></div>';
        }
        return `
          <div class="card ${card.color}">
            <div class="rank">${card.rank}</div>
            <div class="suit">${card.suit}</div>
          </div>
        `;
      }

      function renderDealer() {
        if (state.dealer.cards.length === 0) {
          el.dealerZone.innerHTML = '';
          el.dealerLabel.classList.remove('show');
          return;
        }

        const cardsHtml = state.dealer.cards.map((card, index) => {
          const hidden = state.dealer.hidden && index === 1;
          return renderCard(card, hidden);
        }).join('');

        const visibleCards = state.dealer.hidden ? [state.dealer.cards[0]] : state.dealer.cards;
        const score = displayScore(visibleCards);
        const badgeText = state.dealer.hidden ? score : displayScore(state.dealer.cards);

        el.dealerZone.innerHTML = `
          <div class="hand active">
            <div class="cards">${cardsHtml}</div>
            <div class="badges">
              <div class="score-badge">${badgeText}</div>
            </div>
          </div>
        `;

        if (!state.dealer.hidden && state.dealer.cards.length > 0) {
          el.dealerLabel.classList.add('show');
        } else {
          el.dealerLabel.classList.remove('show');
        }
      }

      function handStatusText(hand) {
        switch (hand.result) {
          case 'blackjack': return 'Blackjack';
          case 'win': return 'Win';
          case 'lose': return 'Lose';
          case 'push': return 'Push';
          case 'bust': return 'Bust';
          case 'surrender': return 'Surrender';
          default: return '';
        }
      }

      function renderPlayers() {
        if (state.hands.length === 0) {
          el.playerZone.innerHTML = '';
          el.betStack.innerHTML = renderChipStack(state.currentBet);
          el.playerLabel.textContent = 'Tap Deal';
          return;
        }

        const html = state.hands.map((hand, index) => {
          const active = state.roundActive && state.phase === 'player' && index === state.activeHandIndex;
          const status = handStatusText(hand);
          const cardsHtml = hand.cards.map(card => renderCard(card)).join('');
          const score = displayScore(hand.cards);
          return `
            <div class="hand ${active ? 'active' : ''} ${active ? '' : 'inactive'}">
              <div class="cards">${cardsHtml}</div>
              <div class="badges">
                <div class="score-badge">${score}</div>
                <div class="bet-badge">Bet ${formatNumber(hand.bet)}</div>
                ${status ? `<div class="status-badge">${status}</div>` : ''}
              </div>
            </div>
          `;
        }).join('');

        el.playerZone.innerHTML = html;
        el.betStack.innerHTML = '';

        if (state.roundActive) {
          el.playerLabel.textContent = state.hands.length > 1 ? `Hand ${state.activeHandIndex + 1}` : 'Your hand';
        } else if (state.roundSettled) {
          el.playerLabel.textContent = 'Next round';
        } else {
          el.playerLabel.textContent = 'Tap Deal';
        }
      }

      function renderChipStack(amount) {
        if (amount <= 0) return '';
        const chipCount = Math.max(1, Math.min(4, Math.ceil(amount / 100)));
        let chips = '';
        for (let i = 0; i < chipCount; i++) {
          chips += `<div class="chip" style="bottom:${i * 7}px">${amount}</div>`;
        }
        return `<div class="chip-stack">${chips}</div>`;
      }

      function renderMessage() {
        el.messageMain.textContent = state.message.main;
        el.messageSub.textContent = state.message.sub;
        el.roundMessage.classList.toggle('show', state.message.visible && !!state.message.main);
      }

      function renderStats() {
        const entries = [
          ['Rounds', state.stats.rounds],
          ['Wins', state.stats.wins],
          ['Losses', state.stats.losses],
          ['Pushes', state.stats.pushes],
          ['Blackjacks', state.stats.blackjacks],
          ['Best bankroll', formatNumber(state.stats.bestBankroll)],
          ['Biggest win', formatNumber(state.stats.biggestWin)]
        ];
        el.statsList.innerHTML = entries.map(([label, value]) => `
          <div class="stat-row">
            <span>${label}</span>
            <strong>${value}</strong>
          </div>
        `).join('');
      }

      function renderActions() {
        let buttons = [];
        if (!state.roundActive) {
          buttons = [
            `<button class="btn btn-primary" id="dealBtn">${state.roundSettled ? 'Deal Again' : 'Deal'}</button>`
          ];
          el.actionControls.className = 'action-controls three';
        } else if (state.phase === 'player') {
          const hand = activeHand();
          buttons = [
            `<button class="btn btn-primary" id="hitBtn">Hit</button>`,
            `<button class="btn btn-secondary" id="doubleBtn" ${canDouble(hand) ? '' : 'disabled'}>x2</button>`,
            `<button class="btn btn-secondary" id="standBtn">Stand</button>`
          ];
          if (canSplit(hand)) {
            buttons.push(`<button class="btn btn-secondary" id="splitBtn">Split</button>`);
            el.actionControls.className = 'action-controls four';
          } else {
            el.actionControls.className = 'action-controls three';
          }
        } else {
          buttons = [`<button class="btn btn-primary" id="dealBtn">Deal Again</button>`];
          el.actionControls.className = 'action-controls three';
        }

        el.actionControls.innerHTML = buttons.join('');

        const dealBtn = document.getElementById('dealBtn');
        const hitBtn = document.getElementById('hitBtn');
        const standBtn = document.getElementById('standBtn');
        const doubleBtn = document.getElementById('doubleBtn');
        const splitBtn = document.getElementById('splitBtn');

        if (dealBtn) dealBtn.addEventListener('click', () => {
          if (state.roundSettled) resetTable();
          startRound();
        });
        if (hitBtn) hitBtn.addEventListener('click', hit);
        if (standBtn) standBtn.addEventListener('click', stand);
        if (doubleBtn) doubleBtn.addEventListener('click', doubleDown);
        if (splitBtn) splitBtn.addEventListener('click', splitHand);
      }

      function renderFooter() {
        el.bankrollValue.textContent = formatNumber(state.bankroll);
        el.betPillValue.textContent = formatNumber(state.currentBet);
        el.betStack.innerHTML = state.hands.length === 0 ? renderChipStack(state.currentBet) : '';
        el.editBetBtn.disabled = state.roundActive;
        el.chipsBtn.disabled = false;
        el.bottomNote.textContent = state.roundActive
          ? 'Tap Hit, Stand, x2 or Split when available'
          : 'Blackjack pays 3:2 • Dealer stands on soft 17';
      }

      function render() {
        renderDealer();
        renderPlayers();
        renderMessage();
        renderActions();
        renderFooter();
        renderStats();
        syncBetSheet();
      }

      function setupChipGrid() {
        el.betChipGrid.innerHTML = CHIP_VALUES.map(value => `<button class="chip-btn" data-chip="${value}">${value}</button>`).join('');
        el.betChipGrid.addEventListener('click', (event) => {
          const btn = event.target.closest('[data-chip]');
          if (!btn) return;
          adjustEditingBet(Number(btn.dataset.chip));
        });
      }

      function setupEvents() {
        el.editBetBtn.addEventListener('click', openBetSheet);
        el.statsBtn.addEventListener('click', openStatsSheet);
        el.chipsBtn.addEventListener('click', addChips);
        el.saveBetBtn.addEventListener('click', saveBet);
        el.sheetBackdrop.addEventListener('click', closeAllSheets);

        document.querySelectorAll('[data-close-sheet]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-close-sheet');
            closeSheet(document.getElementById(id));
          });
        });

        window.addEventListener('keydown', (event) => {
          if (event.key === 'Escape') closeAllSheets();
          if (state.roundActive && state.phase === 'player') {
            if (event.key.toLowerCase() === 'h') hit();
            if (event.key.toLowerCase() === 's') stand();
            if (event.key.toLowerCase() === 'd') doubleDown();
            if (event.key.toLowerCase() === 'p') splitHand();
          } else if (!state.roundActive && event.key === ' ') {
            event.preventDefault();
            if (state.roundSettled) resetTable();
            startRound();
          }
        });

        let pressTimer = null;
        const holdTarget = el.floatingChip;
        holdTarget.addEventListener('click', () => {
          state.editingBet = 5;
          syncBetSheet();
        });
        holdTarget.addEventListener('pointerdown', () => {
          pressTimer = setTimeout(() => {
            state.editingBet = Math.max(5, Math.min(state.bankroll, state.editingBet - 25));
            syncBetSheet();
          }, 280);
        });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(type => {
          holdTarget.addEventListener(type, () => clearTimeout(pressTimer));
        });
      }

      function init() {
        state.deck = createDeck();
        setupChipGrid();
        setupEvents();
        render();
      }

      init();
    })();