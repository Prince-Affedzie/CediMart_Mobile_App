// src/vendorscreens/VendorSupportScreen.js
import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Linking, Alert, StatusBar, Animated, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

// ─── Navy + Orange Brand Palette ────────────────────────────────────────────
const C = {
  bg:           '#FFFFFF',
  surface:      '#FFFFFF',
  elev:         '#F3F5F8',
  border:       '#E4E8EE',

  t1:           '#14213D',
  t2:           '#4B5A75',
  t3:           '#7D8797',

  brand:        '#0F2347',
  brandL:       '#1B3566',
  brandD:       '#0F2347',
  brandBg:      'rgba(15, 35, 71, 0.06)',
  brandBorder:  '#E4E8EE',

  accent:       '#EA580C',
  accentL:      '#F97316',
  accentBg:     '#FFF7ED',
  accentBorder: '#FED7AA',

  success:      '#059669',
  successBg:    '#ECFDF5',
  successBorder:'#A7F3D0',

  danger:       '#DC2626',
  dangerBg:     '#FEF2F2',
  dangerBorder: '#FECACA',

  info:         '#0284C7',
  infoBg:       '#F0F9FF',
  infoBorder:   '#BAE6FD',

  whatsapp:     '#25D366',
  whatsappBg:   '#ECFDF3',

  white:        '#FFFFFF',
  black:        '#000000',
};

const VendorSupportScreen = ({ navigation }) => {
  const [activeFAQ, setActiveFAQ] = useState(null);
  const [selectedTopic, setSelectedTopic] = useState('general');
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const supportTopics = [
    { id: 'selling', label: 'Selling', icon: 'storefront-outline' },
    { id: 'delivery', label: 'Delivery', icon: 'bicycle-outline' },
    { id: 'payments', label: 'Payments', icon: 'card-outline' },
    { id: 'account', label: 'Account', icon: 'person-outline' },
    { id: 'general', label: 'General', icon: 'help-circle-outline' },
  ];

  const faqs = [
    { id: 1, question: 'How do I list a product for sale?', answer: 'Tap the "Add Product" button on your dashboard, upload photos, fill in the product details (name, category, condition, price), select your location, and publish. Your listing will be visible to buyers across Ghana immediately.', category: 'selling' },
    { id: 2, question: 'How does the escrow payment system work?', answer: 'When a customer places an order, the payment is held securely by Cedimart in escrow. The funds are only released to you after the order has been confirmed as delivered — either by our delivery team or directly from you to the customer. This protects both you and the buyer.', category: 'payments' },
    { id: 3, question: 'When do I receive my money after a sale?', answer: 'Your earnings are released to your registered mobile money account or bank account within 24-48 hours after the order is confirmed as delivered. You\'ll receive a notification when the funds have been transferred.', category: 'payments' },
    { id: 4, question: 'Are there any fees or commissions?', answer: 'Yes, Cedimart charges a 7% platform fee on each successful sale to cover platform operations, payment processing, and delivery logistics. If the sale came through a referral link, an additional 3% is deducted as a reward for the person who shared your product — totaling 10% on referral sales. Direct sales only have the 7% platform fee.', category: 'payments' },
    { id: 5, question: 'How does delivery work?', answer: 'Cedimart handles all deliveries. Once an order is placed, our delivery team will pick up the item from you (or you can drop it off at our nearest collection point) and deliver it to the customer. You\'ll be notified at each stage — pickup, in transit, and delivered.', category: 'delivery' },
    { id: 6, question: 'What if a customer wants to return an item?', answer: 'If a customer reports an issue within 24 hours of delivery, our support team will review the case. If the item is not as described or damaged, we facilitate a return and refund. We always contact you first to resolve the matter fairly.', category: 'selling' },
    { id: 7, question: 'How do I update my store profile?', answer: 'Go to your Account screen from the dashboard. You can update your store name, profile photo, store banner, location area, phone number, and bio. Tap the edit icon to make changes, then save.', category: 'account' },
    { id: 8, question: 'Why is my store showing as "Pending Verification"?', answer: 'All new vendor accounts go through a verification process to ensure trust and safety on the platform. This usually takes 24-48 hours. Once verified, you\'ll receive a notification and your store will show as "Verified" — which increases buyer confidence.', category: 'account' },
    { id: 9, question: 'Can I sell to buyers in multiple regions?', answer: 'Yes. Your store can be discovered by buyers anywhere in Ghana through search. We recommend setting your location to where you\'re physically based for easier delivery logistics, but you\'re not limited to a single region.', category: 'selling' },
    { id: 10, question: 'How do I handle a dispute with a buyer?', answer: 'If there\'s a disagreement with a buyer, contact our support team immediately via WhatsApp or phone. We\'ll mediate the situation fairly, reviewing product descriptions, photos, and communication history to reach a resolution.', category: 'general' },
    { id: 11, question: 'What products are prohibited from sale?', answer: 'We do not allow the sale of counterfeit goods, stolen items, weapons, alcohol, drugs, or any items that violate Ghanaian law. Violations may result in account suspension.', category: 'general' },
    { id: 12, question: 'How do I boost my product visibility?', answer: 'Use clear, well-lit photos, write detailed descriptions, set competitive prices, and select relevant categories and tags like "Featured" or "Trending". Products with better ratings and more views naturally rank higher.', category: 'selling' },
  ];

  const handleCall = (phoneNumber) => {
    Alert.alert('Call Support', `Do you want to call ${phoneNumber}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Call', onPress: () => Linking.openURL(`tel:${phoneNumber}`) },
    ]);
  };

  const handleEmail = () => Linking.openURL('mailto:vendors@cedimart.com?subject=Cedimart Vendor Support');
  const handleWhatsApp = () => Linking.openURL('https://wa.me/233505671577?text=Hello%20Cedimart%20Vendor%20Support');
  const handleFAQToggle = (id) => setActiveFAQ(activeFAQ === id ? null : id);
  const filteredFAQs = selectedTopic === 'all' ? faqs : faqs.filter((faq) => faq.category === selectedTopic);

  const channels = [
    { id: 'whatsapp', label: 'WhatsApp', sub: 'Fastest response', icon: 'logo-whatsapp', color: C.whatsapp, bg: C.whatsappBg, onPress: handleWhatsApp },
    { id: 'call', label: 'Call Us', sub: '+233 50 567 1577', icon: 'call', color: C.info, bg: C.infoBg, onPress: () => handleCall('+233505671577') },
    { id: 'email', label: 'Email', sub: 'Within 2 hours', icon: 'mail', color: C.brand, bg: C.brandBg, onPress: handleEmail },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar backgroundColor={C.brandD} barStyle="light-content" />

      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={C.t1} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Vendor Support</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.heroCircle1} />
          <View style={styles.heroCircle2} />

          <Text style={styles.heroTitle}>Vendor Help Center</Text>
          <Text style={styles.heroSub}>Everything you need to know{'\n'}about selling on Cedimart</Text>
          <View style={styles.availPill}>
            <View style={styles.availDot} />
            <Text style={styles.availText}>Vendor support · 8AM – 8PM daily</Text>
          </View>
        </View>

        {/* How it works */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>HOW CEDIMART WORKS FOR YOU</Text>
          <View style={styles.stepsContainer}>
            {[
              { icon: 'camera-outline', title: 'List Your Items', desc: 'Upload photos, set your price, and publish your listing' },
              { icon: 'cart-outline', title: 'We Handle Orders', desc: 'Customers buy through the app, payment is held securely in escrow' },
              { icon: 'bicycle-outline', title: 'We Deliver', desc: 'Our team picks up and delivers to the customer' },
              { icon: 'wallet-outline', title: 'You Get Paid', desc: 'Funds released to you after confirmed delivery' },
            ].map((step, i) => (
              <View key={i} style={styles.stepRow}>
                <View style={styles.stepNumber}><Text style={styles.stepNumberText}>{i + 1}</Text></View>
                <View style={[styles.stepIconWrap, { backgroundColor: C.brandBg }]}>
                  <Ionicons name={step.icon} size={20} color={C.brand} />
                </View>
                <View style={styles.stepInfo}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepDesc}>{step.desc}</Text>
                </View>
              </View>
            ))}
          </View>
          <View style={styles.escrowBanner}>
            <Ionicons name="shield-checkmark-outline" size={20} color={C.brandD} />
            <View style={{ flex: 1 }}>
              <Text style={styles.escrowTitle}>Secure Escrow Payments</Text>
              <Text style={styles.escrowText}>All payments are held securely until the buyer confirms delivery. Your money is always protected.</Text>
            </View>
          </View>
        </View>

        {/* Fees & Commission */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <View style={styles.cardTitleIcon}>
              <Ionicons name="calculator-outline" size={16} color={C.brand} />
            </View>
            <Text style={styles.cardTitle}>Commission & Fees</Text>
          </View>

          <View style={styles.feeTable}>
            <View style={styles.feeRow}>
              <View style={styles.feeInfo}>
                <Ionicons name="pricetag-outline" size={16} color={C.brand} />
                <Text style={styles.feeLabel}>Platform Fee</Text>
              </View>
              <Text style={styles.feeValue}>7% per sale</Text>
            </View>
            <View style={styles.feeRow}>
              <View style={styles.feeInfo}>
                <Ionicons name="people-outline" size={16} color={C.accent} />
                <Text style={styles.feeLabel}>Referrer Reward</Text>
              </View>
              <Text style={[styles.feeValue, { color: C.accent }]}>3% (referral sales only)</Text>
            </View>
            <View style={styles.feeRow}>
              <View style={styles.feeInfo}>
                <Ionicons name="card-outline" size={16} color={C.brand} />
                <Text style={styles.feeLabel}>Payment Processing</Text>
              </View>
              <Text style={styles.feeValue}>Included</Text>
            </View>
            <View style={styles.feeRow}>
              <View style={styles.feeInfo}>
                <Ionicons name="bicycle-outline" size={16} color={C.brand} />
                <Text style={styles.feeLabel}>Delivery Logistics</Text>
              </View>
              <Text style={styles.feeValue}>Included</Text>
            </View>
          </View>

          <View style={styles.feeExample}>
            <Text style={styles.feeExampleTitle}>Example Payout (Direct Sale)</Text>
            <View style={styles.feeExampleRow}>
              <Text style={styles.feeExampleLabel}>Product sold for</Text>
              <Text style={styles.feeExampleValue}>GH₵ 100.00</Text>
            </View>
            <View style={styles.feeExampleRow}>
              <Text style={styles.feeExampleLabel}>Platform fee (7%)</Text>
              <Text style={[styles.feeExampleValue, { color: C.danger }]}>- GH₵ 7.00</Text>
            </View>
            <View style={styles.feeExampleDivider} />
            <View style={styles.feeExampleRow}>
              <Text style={[styles.feeExampleLabel, { fontWeight: '800' }]}>You receive</Text>
              <Text style={[styles.feeExampleValue, { color: C.brand, fontWeight: '800' }]}>GH₵ 93.00</Text>
            </View>
          </View>

          <View style={[styles.feeExample, { backgroundColor: C.accentBg, borderColor: C.accentBorder, marginTop: 10 }]}>
            <Text style={[styles.feeExampleTitle, { color: C.accent }]}>Example Payout (Referral Sale)</Text>
            <View style={styles.feeExampleRow}>
              <Text style={styles.feeExampleLabel}>Product sold for</Text>
              <Text style={styles.feeExampleValue}>GH₵ 100.00</Text>
            </View>
            <View style={styles.feeExampleRow}>
              <Text style={styles.feeExampleLabel}>Platform fee (7%)</Text>
              <Text style={[styles.feeExampleValue, { color: C.danger }]}>- GH₵ 7.00</Text>
            </View>
            <View style={styles.feeExampleRow}>
              <Text style={styles.feeExampleLabel}>Referrer reward (3%)</Text>
              <Text style={[styles.feeExampleValue, { color: C.danger }]}>- GH₵ 3.00</Text>
            </View>
            <View style={styles.feeExampleDivider} />
            <View style={styles.feeExampleRow}>
              <Text style={[styles.feeExampleLabel, { fontWeight: '800' }]}>You receive</Text>
              <Text style={[styles.feeExampleValue, { color: C.brand, fontWeight: '800' }]}>GH₵ 90.00</Text>
            </View>
          </View>
        </View>

        {/* Contact Channels */}
        <View style={styles.channelsCard}>
          <Text style={styles.cardLabel}>REACH VENDOR SUPPORT</Text>
          <View style={styles.channelsRow}>
            {channels.map((ch) => (
              <TouchableOpacity key={ch.id} style={[styles.channelBtn, { backgroundColor: ch.bg }]} onPress={ch.onPress} activeOpacity={0.75}>
                <View style={[styles.channelIconWrap, { backgroundColor: ch.color }]}>
                  <Ionicons name={ch.icon} size={22} color="#fff" />
                </View>
                <Text style={[styles.channelLabel, { color: ch.color }]}>{ch.label}</Text>
                <Text style={styles.channelSub}>{ch.sub}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* FAQ */}
        <View style={styles.card}>
          <View style={styles.faqHeaderRow}>
            <View style={styles.cardTitleRow}>
              <View style={styles.cardTitleIcon}>
                <Ionicons name="chatbubble-ellipses" size={16} color={C.brand} />
              </View>
              <Text style={styles.cardTitle}>Frequently Asked Questions</Text>
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.topicsScroll}>
            <TouchableOpacity style={[styles.topicChip, selectedTopic === 'all' && styles.topicChipActive]} onPress={() => setSelectedTopic('all')}>
              <Text style={[styles.topicChipText, selectedTopic === 'all' && styles.topicChipTextActive]}>All</Text>
            </TouchableOpacity>
            {supportTopics.map((t) => (
              <TouchableOpacity key={t.id} style={[styles.topicChip, selectedTopic === t.id && styles.topicChipActive]} onPress={() => setSelectedTopic(t.id)}>
                <Ionicons name={t.icon} size={12} color={selectedTopic === t.id ? '#fff' : C.t2} style={{ marginRight: 5 }} />
                <Text style={[styles.topicChipText, selectedTopic === t.id && styles.topicChipTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <View style={styles.faqList}>
            {filteredFAQs.length === 0 ? (
              <View style={styles.emptyFAQ}>
                <Ionicons name="search-outline" size={40} color={C.t3} />
                <Text style={styles.emptyFAQText}>No FAQs for this topic</Text>
                <TouchableOpacity onPress={() => setSelectedTopic('all')}>
                  <Text style={styles.emptyFAQLink}>View all FAQs →</Text>
                </TouchableOpacity>
              </View>
            ) : (
              filteredFAQs.map((faq, idx) => (
                <View key={faq.id} style={[styles.faqItem, idx === filteredFAQs.length - 1 && { borderBottomWidth: 0 }]}>
                  <TouchableOpacity style={styles.faqRow} onPress={() => handleFAQToggle(faq.id)} activeOpacity={0.7}>
                    <View style={styles.faqNumBadge}>
                      <Text style={styles.faqNum}>{String(idx + 1).padStart(2, '0')}</Text>
                    </View>
                    <Text style={styles.faqQ}>{faq.question}</Text>
                    <Ionicons name={activeFAQ === faq.id ? 'remove' : 'add'} size={20} color={activeFAQ === faq.id ? C.brand : C.t3} />
                  </TouchableOpacity>
                  {activeFAQ === faq.id && (
                    <View style={styles.faqAnswer}>
                      <Text style={styles.faqAnswerText}>{faq.answer}</Text>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        </View>

        {/* CTA Footer */}
        <View style={styles.ctaFooter}>
          <View style={styles.ctaIconRow}>
            <View style={styles.ctaIcon}><Ionicons name="headset" size={22} color={C.brand} /></View>
          </View>
          <Text style={styles.ctaTitle}>Need urgent help?</Text>
          <Text style={styles.ctaSub}>Our vendor support team is ready to assist with any issues — from orders and payments to account questions.</Text>
          <View style={styles.ctaButtons}>
            <TouchableOpacity style={styles.ctaPrimary} onPress={handleWhatsApp} activeOpacity={0.85}>
              <Ionicons name="logo-whatsapp" size={16} color="#fff" />
              <Text style={styles.ctaPrimaryText}>Chat on WhatsApp</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.ctaSecondary} onPress={() => handleCall('+233505671577')} activeOpacity={0.85}>
              <Ionicons name="call-outline" size={16} color={C.brand} />
              <Text style={styles.ctaSecondaryText}>Call Now</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

// ─── Styles ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  topBar: {
    backgroundColor: C.surface, flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14,
  },
  backBtn: { padding: 4, width: 36 },
  topBarTitle: {
    flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700',
    color: C.t1, letterSpacing: 0.3,
  },
  scrollContent: { paddingBottom: 20 },

  hero: {
    backgroundColor: C.brand, borderRadius: 24,
    marginHorizontal: 8, marginBottom: 8,
    paddingTop: 32, paddingBottom: 52,
    alignItems: 'center', overflow: 'hidden', position: 'relative',
  },
  heroCircle1: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
    top: -50, right: -50,
  },
  heroCircle2: {
    position: 'absolute', width: 140, height: 140, borderRadius: 70,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
    top: 50, left: -40,
  },
  heroIconRing: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 20, borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  heroIconInner: {
    width: 62, height: 62, borderRadius: 31,
    backgroundColor: C.white, justifyContent: 'center', alignItems: 'center',
  },
  heroTitle: {
    fontSize: 26, fontWeight: '800', color: '#fff',
    letterSpacing: -0.4, marginBottom: 10,
  },
  heroSub: {
    fontSize: 14, color: 'rgba(255,255,255,0.72)',
    textAlign: 'center', lineHeight: 22, marginBottom: 24,
  },
  availPill: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    gap: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
  },
  availDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#4ADE80' },
  availText: { fontSize: 12, color: 'rgba(255,255,255,0.85)', fontWeight: '500' },

  card: {
    backgroundColor: C.surface, marginHorizontal: 16, marginBottom: 14,
    borderRadius: 20, padding: 20,
    shadowColor: C.black, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04, shadowRadius: 12, elevation: 3,
    borderWidth: 1, borderColor: C.border,
  },
  cardLabel: {
    fontSize: 10, fontWeight: '700', color: C.t3,
    letterSpacing: 1.2, marginBottom: 16,
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  cardTitleIcon: {
    width: 30, height: 30, borderRadius: 9,
    backgroundColor: C.brandBg, justifyContent: 'center', alignItems: 'center',
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: C.t1 },

  stepsContainer: { gap: 4, marginBottom: 16 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  stepNumber: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: C.brand, justifyContent: 'center', alignItems: 'center',
  },
  stepNumberText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  stepIconWrap: {
    width: 38, height: 38, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center',
  },
  stepInfo: { flex: 1 },
  stepTitle: { fontSize: 13, fontWeight: '700', color: C.t1, marginBottom: 2 },
  stepDesc: { fontSize: 11, color: C.t2, lineHeight: 15 },

  escrowBanner: {
    flexDirection: 'row', gap: 12,
    backgroundColor: C.brandBg, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: C.brandBorder, alignItems: 'flex-start',
  },
  escrowTitle: { fontSize: 13, fontWeight: '700', color: C.brandD, marginBottom: 3 },
  escrowText: { fontSize: 11, color: C.brandD, lineHeight: 17 },

  feeTable: {
    backgroundColor: C.elev, borderRadius: 14, padding: 14, marginBottom: 14,
  },
  feeRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  feeInfo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  feeLabel: { fontSize: 13, color: C.t1, fontWeight: '500' },
  feeValue: { fontSize: 13, fontWeight: '700', color: C.brand },

  feeExample: {
    backgroundColor: C.brandBg, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: C.brandBorder,
  },
  feeExampleTitle: { fontSize: 12, fontWeight: '700', color: C.brandD, marginBottom: 10 },
  feeExampleRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  feeExampleLabel: { fontSize: 12, color: C.brandD },
  feeExampleValue: { fontSize: 12, fontWeight: '700', color: C.brandD },
  feeExampleDivider: { height: 1, backgroundColor: C.brandBorder, marginVertical: 6 },

  channelsCard: {
    backgroundColor: C.surface, marginHorizontal: 16, marginTop: -26,
    borderRadius: 20, padding: 20,
    shadowColor: C.black, shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07, shadowRadius: 20, elevation: 8,
    marginBottom: 14,
    borderWidth: 1, borderColor: C.border,
  },
  channelsRow: { flexDirection: 'row', gap: 10 },
  channelBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 16, borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)',
  },
  channelIconWrap: {
    width: 44, height: 44, borderRadius: 22,
    justifyContent: 'center', alignItems: 'center', marginBottom: 10,
  },
  channelLabel: { fontSize: 13, fontWeight: '700', marginBottom: 3 },
  channelSub: { fontSize: 10, color: C.t3, textAlign: 'center' },

  faqHeaderRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 16,
  },
  topicsScroll: { paddingBottom: 16, gap: 8 },
  topicChip: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.elev, paddingHorizontal: 13, paddingVertical: 7,
    borderRadius: 20,
  },
  topicChipActive: { backgroundColor: C.brand },
  topicChipText: { fontSize: 12, fontWeight: '600', color: C.t2 },
  topicChipTextActive: { color: '#fff' },
  faqList: {},
  faqItem: { borderBottomWidth: 1, borderBottomColor: C.border },
  faqRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 16, gap: 12,
  },
  faqNumBadge: {
    width: 28, height: 28, borderRadius: 8,
    backgroundColor: C.brandBg, justifyContent: 'center', alignItems: 'center',
  },
  faqNum: { fontSize: 10, fontWeight: '800', color: C.brandD },
  faqQ: { flex: 1, fontSize: 14, fontWeight: '600', color: C.t1, lineHeight: 20 },
  faqAnswer: { paddingLeft: 40, paddingBottom: 16, paddingRight: 4 },
  faqAnswerText: { fontSize: 13, color: C.t2, lineHeight: 21 },
  emptyFAQ: { alignItems: 'center', paddingVertical: 32 },
  emptyFAQText: { fontSize: 14, color: C.t3, marginTop: 10, marginBottom: 8 },
  emptyFAQLink: { fontSize: 13, color: C.brand, fontWeight: '600' },

  ctaFooter: {
    marginHorizontal: 16, marginBottom: 8,
    borderRadius: 22, overflow: 'hidden',
    backgroundColor: C.brand, padding: 28,
    alignItems: 'center', position: 'relative',
  },
  ctaIconRow: { marginBottom: 14 },
  ctaIcon: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.2)',
  },
  ctaTitle: {
    fontSize: 20, fontWeight: '800', color: '#fff',
    letterSpacing: -0.3, marginBottom: 8,
  },
  ctaSub: {
    fontSize: 13, color: 'rgba(255,255,255,0.68)',
    textAlign: 'center', lineHeight: 20, marginBottom: 24,
  },
  ctaButtons: { flexDirection: 'row', gap: 12, width: '100%' },
  ctaPrimary: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.whatsapp, paddingVertical: 14, borderRadius: 14, gap: 8,
  },
  ctaPrimaryText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  ctaSecondary: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingVertical: 14, borderRadius: 14, gap: 8,
  },
  ctaSecondaryText: { fontSize: 14, fontWeight: '700', color: C.brand },
});

export default VendorSupportScreen;